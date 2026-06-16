import { Type, type Static } from '@sinclair/typebox';
import { UserResponse } from '../users/users.schemas.js';

export const LoginBody = Type.Object({
  email: Type.String({ format: 'email', maxLength: 320 }),
  password: Type.String({ minLength: 1, maxLength: 128 }),
});
export type LoginBody = Static<typeof LoginBody>;

export const RefreshBody = Type.Object({
  refreshToken: Type.String({ minLength: 16, maxLength: 512 }),
});
export type RefreshBody = Static<typeof RefreshBody>;

export const TokenPairResponse = Type.Object({
  accessToken: Type.String(),
  refreshToken: Type.String(),
  tokenType: Type.Literal('Bearer'),
  expiresIn: Type.Integer(),
  user: UserResponse,
});
export type TokenPairResponse = Static<typeof TokenPairResponse>;
