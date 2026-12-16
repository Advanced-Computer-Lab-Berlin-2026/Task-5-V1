import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

// Instructor Portal account. Secret fields are marked `select: false`, so a
// query only returns them when it asks for them by name.
const instructorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    username: { type: String, required: true, unique: true, trim: true },
    // stores the bcrypt hash, never the plain-text password
    password: { type: String, required: true, select: false },
    department: { type: String },
    role: { type: String, default: 'instructor' }, // 'instructor' | 'superadmin'

    apiKey: { type: String, select: false },
    privateEmail: { type: String, select: false },
    privatePhone: { type: String, select: false }
  },
  { timestamps: true }
);

// Runs on save() and create(), but not on insertMany() or update queries.
instructorSchema.pre('save', async function () {
  // without this check, saving any other change would hash the hash
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

export const Instructor = mongoose.model('Instructor', instructorSchema);
