'use strict';
const SERVICES = {wash:{name:'Wash only',rate:40},washDry:{name:'Wash & dry',rate:60},full:{name:'Wash, dry & fold',rate:80}};
const ADDONS = {none:{name:'None',price:0},express:{name:'Express service',price:50},pickup:{name:'Pickup & delivery',price:80}};
const STATUSES = ['Pending','Processing','Completed'];
const STORAGE_KEY = 'laundryShopFlow.orders.v1';
const $ = id => document.getElementById(id);
const money = amount => new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'}).format(amount);
let storageError = false;
let orders = loadOrders();
let editingId = null;
function loadOrders(){
  try { const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); if(!Array.isArray(data)) throw new Error('Invalid data'); return data.filter(o=>o && typeof o.id==='string' && typeof o.customer==='string' && Number.isFinite(o.total) && STATUSES.includes(o.status)); }
  catch { storageError = true; return []; }
}
function message(text,error=false){$('message').textContent=text;$('message').classList.toggle('error',error);}
function persist(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(orders));return true;}catch{message('Browser storage is unavailable. Changes are temporary.',true);return false;}}
function calculate(){
  const service=SERVICES[$('service').value];
  const weight=Number($('weight').value);
  const valid=Number.isFinite(weight)&&weight>0&&weight<=1000;
  const kg=valid?weight:0;
  const addon=ADDONS[$('addon').value];
  const subtotal=Math.round(service.rate*kg*100)/100;
  const total=Math.round((subtotal+addon.price)*100)/100;
  $('rate').textContent=money(service.rate);$('weightDisplay').textContent=`${kg} kg`;
  $('subtotal').textContent=money(subtotal);$('addonPrice').textContent=money(addon.price);$('grandTotal').textContent=money(total);
  return {weight:kg,rate:service.rate,addonPrice:addon.price,total};
}
function resetForm(){editingId=null;$('orderForm').reset();$('formTitle').textContent='Create laundry order';$('submitButton').textContent='Save order';$('resetButton').textContent='Clear form';calculate();}
function makeId(){return 'LS-'+Date.now().toString(36).toUpperCase()+'-'+Math.random().toString(36).slice(2,6).toUpperCase();}
function createCell(row,text){const td=document.createElement('td');td.textContent=text;row.append(td);return td;}
function stackedCell(row,main,sub){const td=createCell(row,'');const strong=document.createElement('strong');strong.textContent=main;td.append(strong);if(sub){const small=document.createElement('small');small.textContent=sub;td.append(small);}return td;}
function render(){
  $('totalOrders').textContent=orders.length;
  $('progressOrders').textContent=orders.filter(o=>o.status!=='Completed').length;
  $('completedOrders').textContent=orders.filter(o=>o.status==='Completed').length;
  $('totalRevenue').textContent=money(orders.reduce((sum,o)=>sum+o.total,0));
  const query=$('search').value.trim().toLowerCase();const filter=$('statusFilter').value;
  const visible=orders.filter(o=>(filter==='all'||o.status===filter)&&[o.id,o.customer,o.contact].some(v=>String(v||'').toLowerCase().includes(query)));
  const list=$('orderList');list.replaceChildren();
  for(const o of visible){
    const row=document.createElement('tr');
    stackedCell(row,o.id,new Date(o.createdAt).toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'}));
    const customerCell=stackedCell(row,o.customer,o.contact);if(o.notes)customerCell.title=o.notes;
    stackedCell(row,SERVICES[o.service]?.name||o.service,o.addon==='none'?'':ADDONS[o.addon]?.name||o.addon);
    createCell(row,`${o.weight} kg`);createCell(row,money(o.total));
    const statusCell=createCell(row,'');const select=document.createElement('select');select.className='status-select status-'+o.status.toLowerCase();select.setAttribute('aria-label',`Status of ${o.id}`);
    for(const status of STATUSES){const option=document.createElement('option');option.value=status;option.textContent=status;select.append(option);}select.value=o.status;
    select.addEventListener('change',()=>{o.status=select.value;if(persist())message('Order status updated.');render();});statusCell.append(select);
    const actions=createCell(row,'');for(const [label,handler] of [['Edit',()=>editOrder(o.id)],['Delete',()=>deleteOrder(o.id)]]){const button=document.createElement('button');button.type='button';button.className='action'+(label==='Delete'?' delete':'');button.textContent=label;button.setAttribute('aria-label',`${label} ${o.id}`);button.addEventListener('click',handler);actions.append(button);}
    list.append(row);
  }
  $('emptyState').hidden=visible.length>0;$('emptyState').textContent=orders.length?'No orders match your filters.':'No orders yet. Create your first laundry order above.';
  $('orderCount').textContent=`Showing ${visible.length} of ${orders.length} orders`;
}
function editOrder(id){const o=orders.find(order=>order.id===id);if(!o)return;editingId=id;for(const key of ['customer','contact','service','weight','addon','notes'])$(key).value=o[key]??'';$('formTitle').textContent='Edit laundry order';$('submitButton').textContent='Update order';$('resetButton').textContent='Cancel edit';message('');calculate();$('new-order').scrollIntoView({behavior:'smooth'});$('customer').focus({preventScroll:true});}
function deleteOrder(id){if(!confirm('Delete this laundry order? This cannot be undone.'))return;orders=orders.filter(o=>o.id!==id);if(editingId===id)resetForm();if(persist())message('Order deleted.');render();}
$('orderForm').addEventListener('submit',event=>{
  event.preventDefault();const pricing=calculate();const customer=$('customer').value.trim();
  if(!customer||!pricing.weight){message('Enter a customer name and a valid laundry weight.',true);return;}
  const existing=orders.find(o=>o.id===editingId);
  const order={id:existing?.id||makeId(),createdAt:existing?.createdAt||new Date().toISOString(),status:existing?.status||'Pending',customer,contact:$('contact').value.trim(),service:$('service').value,addon:$('addon').value,notes:$('notes').value.trim(),...pricing};
  if(existing)orders=orders.map(o=>o.id===existing.id?order:o);else orders.unshift(order);
  const saved=persist();resetForm();if(saved)message(existing?'Order updated successfully.':`Order ${order.id} saved successfully.`);render();
});
for(const id of ['service','weight','addon'])$(id).addEventListener('input',calculate);
$('resetButton').addEventListener('click',()=>{resetForm();message('');});
$('search').addEventListener('input',render);$('statusFilter').addEventListener('change',render);
for(const link of document.querySelectorAll('.nav-link'))link.addEventListener('click',()=>{document.querySelectorAll('.nav-link').forEach(a=>a.classList.remove('active'));link.classList.add('active');});
calculate();render();if(storageError)message('Saved orders could not be loaded. Browser storage may be unavailable or invalid.',true);
