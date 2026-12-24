import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { cacheControl } from '../middlewares/cacheControl.js';
import { validate } from '../middlewares/validate.js';
import {
  forgotPasswordSchema,
  loginOtpSchema,
  loginPasswordSchema,
  logoutSchema,
  refreshTokenSchema,
  registerYouthSchema,
  resetPasswordSchema,
  sendOtpSchema,
  verifyOtpSchema,
} from '../validators/auth.validator.js';

const router = Router();

router.use(cacheControl({ publicCache: false }));

// Youth registration & OTP flows
router.post('/register', validate({ body: registerYouthSchema }), authController.registerYouth);
router.post('/otp/send', validate({ body: sendOtpSchema }), authController.sendOtp);
router.post('/otp/verify', validate({ body: verifyOtpSchema }), authController.verifyOtp);

// Login, token rotation, logout & password recovery
router.post('/login', validate({ body: loginPasswordSchema }), authController.loginWithPassword);
router.post('/login/otp', validate({ body: loginOtpSchema }), authController.loginWithOtp);
router.post('/refresh-token', validate({ body: refreshTokenSchema }), authController.refreshToken);
router.post('/logout', authenticate, validate({ body: logoutSchema }), authController.logout);
router.post(
  '/forgot-password',
  validate({ body: forgotPasswordSchema }),
  authController.forgotPassword
);
router.post(
  '/reset-password',
  validate({ body: resetPasswordSchema }),
  authController.resetPassword
);

export default router;
