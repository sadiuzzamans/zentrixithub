import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Admin from './models/Admin.js';

dotenv.config();

const seedAdmin = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI is missing in environment variables');
    }

    await mongoose.connect(process.env.MONGO_URI);

    console.log('MongoDB Connected for Admin Seeding...');

    const email = String(process.env.ADMIN_SEED_EMAIL || 'zentrixithub@gmail.com')
      .trim()
      .toLowerCase();
    const password = String(
      process.env.ADMIN_SEED_PASSWORD || 'StrongAdmin@2026',
    ).trim();
    const name = String(process.env.ADMIN_SEED_NAME || 'Super Admin').trim();

    await Admin.deleteOne({ email });

    const admin = await Admin.create({
      name,
      email,
      password,
      role: 'admin',
    });

    console.log('======================================');
    console.log('✅ Admin created successfully');
    console.log('📧 Email:', admin.email);
    console.log('🔑 Password:', password);
    console.log('======================================');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding admin:', error.message);
    process.exit(1);
  }
};

seedAdmin();
