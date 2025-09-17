// server.js
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet()); // Security headers
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : '*',
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: {
    error: 'Too many requests from this IP, please try again later.'
  }
});
app.use(limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Store submissions in memory (for demo - use database in production)
let submissions = [];

// Validation helper
const validateFormData = (data) => {
  const errors = [];
  
  if (!data.name || typeof data.name !== 'string' || data.name.trim().length < 2) {
    errors.push('Name is required and must be at least 2 characters long');
  }
  
  if (!data.email || typeof data.email !== 'string' || !isValidEmail(data.email)) {
    errors.push('Valid email address is required');
  }
  
  if (!data.message || typeof data.message !== 'string' || data.message.trim().length < 10) {
    errors.push('Message is required and must be at least 10 characters long');
  }
  
  return errors;
};

const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Routes
app.get('/', (req, res) => {
  res.json({
    message: 'Form Submission API is running!',
    endpoints: {
      'POST /submit': 'Submit a form',
      'GET /submissions': 'Get all submissions (admin)',
      'GET /health': 'Health check'
    },
    version: '1.0.0'
  });
});

app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Main form submission endpoint
app.post('/submit', async (req, res) => {
  try {
    const formData = req.body;
    
    // Validate the form data
    const validationErrors = validateFormData(formData);
    if (validationErrors.length > 0) {
      return res.status(400).json({
        success: false,
        errors: validationErrors
      });
    }
    
    // Create submission object
    const submission = {
      id: Date.now().toString(),
      name: formData.name.trim(),
      email: formData.email.trim().toLowerCase(),
      message: formData.message.trim(),
      phone: formData.phone ? formData.phone.trim() : null,
      subject: formData.subject ? formData.subject.trim() : null,
      timestamp: new Date().toISOString(),
      ip: req.ip || req.connection.remoteAddress
    };
    
    // Store submission (in production, save to database)
    submissions.push(submission);
    
    // Log the submission (in production, use proper logging)
    console.log('New form submission:', {
      id: submission.id,
      email: submission.email,
      timestamp: submission.timestamp
    });
    
    // Send success response
    res.status(201).json({
      success: true,
      message: 'Form submitted successfully!',
      submissionId: submission.id
    });
    
  } catch (error) {
    console.error('Error processing form submission:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error. Please try again later.'
    });
  }
});

// Get all submissions (admin endpoint - add authentication in production)
app.get('/submissions', (req, res) => {
  // In production, add authentication/authorization here
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const startIndex = (page - 1) * limit;
  const endIndex = startIndex + limit;
  
  const paginatedSubmissions = submissions
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(startIndex, endIndex);
  
  res.json({
    success: true,
    data: paginatedSubmissions,
    pagination: {
      page,
      limit,
      total: submissions.length,
      totalPages: Math.ceil(submissions.length / limit)
    }
  });
});

// Get specific submission by ID
app.get('/submissions/:id', (req, res) => {
  const submission = submissions.find(sub => sub.id === req.params.id);
  
  if (!submission) {
    return res.status(404).json({
      success: false,
      message: 'Submission not found'
    });
  }
  
  res.json({
    success: true,
    data: submission
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    message: 'Something went wrong!'
  });
});

// Handle 404
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found'
  });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = app;