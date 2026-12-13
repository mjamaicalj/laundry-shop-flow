export const DELIVERY_FEE = 50;

export const DELIVERY_MUNICIPALITY = 'Lingayen';

export const DELIVERY_PROVINCE = 'Pangasinan';

export const DELIVERY_BARANGAYS = Object.freeze([
    'Aliwekwek',
    'Baay',
    'Balangobong',
    'Balococ',
    'Bantayan',
    'Basing',
    'Capandanan',
    'Domalandan Center',
    'Domalandan East',
    'Domalandan West',
    'Dorongan',
    'Dulag',
    'Estanza',
    'Lasip',
    'Libsong East',
    'Libsong West',
    'Malawa',
    'Malimpuec',
    'Maniboc',
    'Matalava',
    'Naguelguel',
    'Namolan',
    'Pangapisan North',
    'Pangapisan Sur',
    'Poblacion',
    'Quibaol',
    'Rosario',
    'Sabangan',
    'Talogtog',
    'Tonton',
    'Tumbar',
    'Wawa'
]);

export const DELIVERY_STATUSES = Object.freeze([
    'pending',
    'out_for_delivery',
    'delivered'
]);

export function calculateDeliveryFee(
    method = 'self_pickup',
    barangay = ''
) {
    if (method === 'self_pickup') {
        return 0;
    }

    if (method !== 'delivery') {
        const error = new Error('Invalid delivery method.');
        error.status = 400;
        throw error;
    }

    if (!DELIVERY_BARANGAYS.includes(barangay)) {
        const error = new Error(
            'Delivery is only available within Lingayen.'
        );

        error.status = 400;
        throw error;
    }

    return DELIVERY_FEE;
}