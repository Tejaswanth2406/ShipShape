import * as authService from './auth.service.js';

export async function register(req, res) {
  const result = await authService.registerUser(req.body);

  res.status(201).json({
    success: true,
    message: 'Registration successful',
    data: result,
  });
}

export async function login(req, res) {
  const result = await authService.loginUser(req.body);

  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: result,
  });
}

export function me(req, res) {
  res.status(200).json({
    success: true,
    message: 'Authenticated user profile',
    data: { user: req.user },
  });
}

export function logout(_req, res) {
  res.status(200).json({
    success: true,
    message: 'Logged out. Discard the access token on the client.',
    data: null,
  });
}
