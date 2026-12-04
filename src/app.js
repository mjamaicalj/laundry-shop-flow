import express from 'express';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Security middleware
app.use(helmet());

// Parse JSON request bodies
app.use(express.json());

// Parse HTML form data
app.use(express.urlencoded({ extended: true }));

// Serve frontend files
app.use(express.static(path.join(__dirname, '../public')));

// Health check API
app.get('/api/health', (req, res) => {
    res.status(200).json({
        success: true,
        system: 'LaundryShopFlow',
        message: 'Server is running successfully'
    });
});

export default app;