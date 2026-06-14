import express, { Application } from 'express';
import cors from 'cors';
import { config } from './config/env';
import { connectDB } from './config/db';
import { notFoundHandler, errorHandler } from './middleware/errorHandler';
import documentRoutes from './routes/documents';
import matchRoutes from './routes/match';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './swagger';
import path from 'path';

const app: Application = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    provider: config.aiProvider,
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/documents', documentRoutes);
app.use('/api/match', matchRoutes);

// Swagger JSON endpoint for Postman import
app.get('/api/docs/swagger.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

// Swagger documentation
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Serve sample output JSON files
app.use(
  '/api/sample-outputs',
  express.static(path.join(__dirname, '../../sample-outputs'))
);

// 404 handler
app.use(notFoundHandler);

// Error handler
app.use(errorHandler);

// Start server
const startServer = async (): Promise<void> => {
  try {
    await connectDB();
    app.listen(config.port, () => {
      console.log(`Server running on port ${config.port}`);
      console.log(`API Documentation: http://localhost:${config.port}/api/docs`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

export default app;
