import { z } from 'zod';

export const contrasenaNueva = z.string().min(8).max(72).regex(/[A-Za-z]/).regex(/[0-9]/);
