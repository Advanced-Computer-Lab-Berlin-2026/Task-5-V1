
import Joi from 'joi';
import bcrypt from 'bcryptjs';
import { Instructor } from '../models/Instructor.js';

// Validate login input
const loginSchema = Joi.object({
  username: Joi.string().trim().min(1).max(100).required(),
  password: Joi.string().min(1).max(200).required(),
}).unknown(false);

// Validate legitimate search fields
const searchSchema = Joi.object({
  name: Joi.string().trim().min(1).max(100),
  department: Joi.string().trim().min(1).max(100),
  role: Joi.string().valid('instructor', 'superadmin'),
}).unknown(false);

// Public profile: never expose secrets
function publicProfile(doc) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    username: doc.username,
    department: doc.department,
    role: doc.role,
  };
}

// Escape special regex characters in user input
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// POST /api/instructors/login
export async function loginInstructor(req, res, next) {
  try {
    const { error, value } = loginSchema.validate(req.body, {
      abortEarly: false,
      convert: false,
    });

    if (error) {
      return res.status(400).json({
        message: 'Invalid login input',
      });
    }

    const { username, password } = value;

    // Find by username only; never use supplied password as a query.
    const instructor = await Instructor.findOne({ username })
      .select('+password');

    if (!instructor) {
      return res.status(401).json({
        message: 'Invalid credentials',
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      instructor.password
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: 'Invalid credentials',
      });
    }

    return res.status(200).json({
      instructor: publicProfile(instructor),
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/instructors
export async function getDirectory(req, res, next) {
  try {
    const instructors = await Instructor.find()
      .select('name department role')
      .sort({ name: 1 })
      .lean();

    return res.status(200).json({ instructors });
  } catch (err) {
    next(err);
  }
}

// GET /api/instructors/search
export async function searchInstructors(req, res, next) {
  try {
    // Only accept known search fields with simple string values.
    // Ignore unknown parameters and nested objects/operators.
    const allowedQuery = {};

    for (const field of ['name', 'department', 'role']) {
      if (typeof req.query[field] === 'string') {
        allowedQuery[field] = req.query[field];
      }
    }

    const { error, value } = searchSchema.validate(allowedQuery, {
      abortEarly: false,
      convert: false,
    });

    if (error) {
      return res.status(400).json({
        message: 'Invalid search parameters',
      });
    }

    const filter = {};

    if (value.name !== undefined) {
      filter.name = {
        $regex: escapeRegex(value.name),
        $options: 'i',
      };
    }

    if (value.department !== undefined) {
      filter.department = value.department;
    }

    if (value.role !== undefined) {
      filter.role = value.role;
    }

    const instructors = await Instructor.find(filter)
      .select('name department role')
      .sort({ name: 1 })
      .lean();

    return res.status(200).json({
      count: instructors.length,
      instructors,
    });
  } catch (err) {
    next(err);
  }
}
