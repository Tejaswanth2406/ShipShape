process.env.NODE_ENV = 'test';
process.env.PORT = '5050';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/shipshape-test';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_SECRET = 'test-secret-value-at-least-32-characters';
process.env.JWT_EXPIRES_IN = '15m';
process.env.LOG_LEVEL = 'silent';
