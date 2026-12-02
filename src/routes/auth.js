// Auth routes — the self-service register flow, mapped to the Auth controller.

const express = require('express');
const authController = require('../controllers/auth.controller');
const passwordResetController = require('../controllers/passwordReset.controller');

const router = express.Router();

router.get('/register', authController.registerForm);
router.post('/register', authController.register);

router.get('/login', authController.loginForm);
router.post('/login', authController.login);

// Sign out is a POST: a link must not end a session by accident.
router.post('/logout', authController.logout);

// Password reset: request a link, then spend it. Public by necessity.
router.get('/forgot-password', passwordResetController.forgotForm);
router.post('/forgot-password', passwordResetController.forgot);
router.get('/reset-password/:token', passwordResetController.resetForm);
router.post('/reset-password/:token', passwordResetController.reset);

module.exports = router;
