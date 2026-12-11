import app from './app.js';

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log('====================================');
    console.log('       LaundryShopFlow System       ');
    console.log('====================================');
    console.log(`Server running on port ${PORT}`);
    console.log(`Website: http://localhost:${PORT}`);
    console.log(`API: http://localhost:${PORT}/api/health`);
});