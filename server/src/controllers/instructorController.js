import bcrypt from 'bcryptjs';
import { Instructor } from '../models/Instructor.js';

function publicProfile(doc) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    username: doc.username,
    department: doc.department,
    role: doc.role
  };
}

export async function loginInstructor(req, res, next) {
  try {
    const { username, password } = req.body || {};

    if (
      typeof username !== 'string' ||
      typeof password !== 'string' ||
      !username.trim() ||
      !password ||
      username.length > 100 ||
      Buffer.byteLength(password, 'utf8') > 72
    ) {
      return res.status(400).json({
        message: 'Invalid username or password format'
      });
    }

    const instructor = await Instructor.findOne({
      username: username.trim()
    }).select('+password');

    if (!instructor) {
      return res.status(401).json({
        message: 'Invalid credentials'
      });
    }

    const valid = await bcrypt.compare(
      password,
      instructor.password
    );

    if (!valid) {
      return res.status(401).json({
        message: 'Invalid credentials'
      });
    }

    return res.json({
      instructor: publicProfile(instructor)
    });
  } catch (err) {
    next(err);
  }
}

export async function getDirectory(req, res, next) {
  try {
    const instructors = await Instructor.find()
      .select('name department role')
      .sort({ name: 1 })
      .lean();

    res.json({ instructors });
  } catch (err) {
    next(err);
  }
}

export async function searchInstructors(req, res, next) {
  try {
    const allowed = ['name', 'department', 'role'];
    const filter = {};

    for (const key of Object.keys(req.query)) {
      const value = req.query[key];

      if (
        !allowed.includes(key) ||
        typeof value !== 'string' ||
        value.length > 100
      ) {
        return res.status(400).json({
          message: 'Invalid search parameters'
        });
      }

      if (key === 'name') {
        const safe = value.replace(
          /[.*+?^${}()|[\]\\]/g,
          '\\$&'
        );

        filter.name = new RegExp(safe, 'i');
      } else {
        filter[key] = value;
      }
    }

    const instructors = await Instructor.find(filter)
      .select('name department role')
      .lean();

    res.json({
      count: instructors.length,
      instructors
    });
  } catch (err) {
    next(err);
  }
}