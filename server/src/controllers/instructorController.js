import Joi from 'joi';
import bcrypt from 'bcryptjs';
import { Instructor } from '../models/Instructor.js';

// Two layers protect these handlers from NoSQL injection:
//   1. express-mongo-sanitize (app.js) removes keys such as $ne, $regex and
//      $where from every request. It knows nothing about types or fields.
//   2. Joi (below) checks that each value is a plain string and lists the only
//      fields a client may use. It knows nothing about MongoDB.

const PUBLIC_FIELDS = 'name department role';

const loginSchema = Joi.object({
  username: Joi.string().trim().max(100).required(),
  password: Joi.string().max(200).required()
});

// Any field that is not listed here is dropped by stripUnknown.
const searchSchema = Joi.object({
  name: Joi.string().trim().max(100).allow(''),
  department: Joi.string().trim().max(100).allow('')
});

// Compared against when the username does not exist, so that both failures take
// about the same time and the response does not reveal which usernames are real.
const DUMMY_HASH = bcrypt.hashSync('no-such-account', 10);

function publicProfile(doc) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    username: doc.username,
    department: doc.department,
    role: doc.role
  };
}

// Matches the text anywhere, ignoring case. Escaping makes characters such as
// '.' and '*' literal, so a client cannot supply its own pattern.
function containsText(text) {
  return new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

// POST /api/instructors/login
export async function loginInstructor(req, res, next) {
  try {
    const { value, error } = loginSchema.validate(req.body);
    if (error) return res.status(400).json({ message: error.message });

    // The password is never part of the query, so it cannot be probed with one
    const instructor = await Instructor.findOne({ username: value.username }).select('+password');
    const ok = await bcrypt.compare(value.password, instructor?.password ?? DUMMY_HASH);
    if (!instructor || !ok) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    res.json({ instructor: publicProfile(instructor) });
  } catch (err) {
    next(err);
  }
}

// GET /api/instructors
export async function getDirectory(req, res, next) {
  try {
    const instructors = await Instructor.find()
      .select(PUBLIC_FIELDS)
      .sort({ name: 1 })
      .lean();
    res.json({ instructors });
  } catch (err) {
    next(err);
  }
}

// GET /api/instructors/search?name=Smith&department=CS
export async function searchInstructors(req, res, next) {
  try {
    const { value, error } = searchSchema.validate(req.query, { stripUnknown: true });
    if (error) return res.status(400).json({ message: error.message });

    // Build the filter field by field instead of passing req.query to MongoDB
    const filter = {};
    if (value.name) filter.name = containsText(value.name);
    if (value.department) filter.department = containsText(value.department);

    const instructors = await Instructor.find(filter).select(PUBLIC_FIELDS).lean();
    res.json({ count: instructors.length, instructors });
  } catch (err) {
    next(err);
  }
}
