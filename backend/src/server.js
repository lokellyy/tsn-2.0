import mongoose from 'mongoose';
import { server, io } from './app.js';

// In production, refuse to start with missing or placeholder secrets.
if (process.env.NODE_ENV === 'production') {
  const weak = ['JWT_SECRET', 'JWT_REFRESH_SECRET'].filter((k) => {
    const v = process.env[k] || '';
    return v.length < 32 || /dev-only|change-in-production|secret$/.test(v);
  });
  if (weak.length) {
    console.error(`Set strong values for ${weak.join(' and ')} before running in production.`);
    process.exit(1);
  }
}

// Connect to MongoDB and start server
const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGO_URI || 'mongodb://localhost:27017/socialapp')
  .then(() => {
    console.log('MongoDB connected');
    server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err);
    process.exit(1);
  });

export { io };
