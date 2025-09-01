// middleware/validation.ts
import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { 
  FTPConnectionValidation, 
  PathValidation, 
  BulkDeleteValidation, 
  BulkMoveValidation 
} from '../types/ftp.types';

export const validateFTPConnection = (
  req: Request, 
  res: Response, 
  next: NextFunction
): void => {
  const schema = Joi.object<FTPConnectionValidation>({
    host: Joi.string().hostname().required().messages({
      'string.hostname': 'Host must be a valid hostname or IP address',
      'any.required': 'Host is required'
    }),
    port: Joi.number().integer().min(1).max(65535).optional().messages({
      'number.integer': 'Port must be an integer',
      'number.min': 'Port must be between 1 and 65535',
      'number.max': 'Port must be between 1 and 65535'
    }),
    username: Joi.string().min(1).required().messages({
      'string.min': 'Username cannot be empty',
      'any.required': 'Username is required'
    }),
    password: Joi.string().required().messages({
      'any.required': 'Password is required'
    })
  });

  const { error } = schema.validate(req.body);
  if (error) {
    res.status(400).json({
      error: 'Validation failed',
      details: error.details[0]?.message,
      field: error.details[0]?.path.join('.'),
      timestamp: new Date().toISOString()
    });
    return;
  }

  next();
};

export const validatePaths = (
  req: Request, 
  res: Response, 
  next: NextFunction
): void => {
  const schema = Joi.object<PathValidation>({
    path: Joi.string().optional(),
    fromPath: Joi.string().when('$requireFromPath', {
      is: true,
      then: Joi.required(),
      otherwise: Joi.optional()
    }),
    toPath: Joi.string().when('$requireToPath', {
      is: true,
      then: Joi.required(),
      otherwise: Joi.optional()
    })
  });

  const context = {
    requireFromPath: 'fromPath' in req.body,
    requireToPath: 'toPath' in req.body
  };

  const { error } = schema.validate(req.body, { context });
  if (error) {
    res.status(400).json({
      error: 'Path validation failed',
      details: error.details[0]?.message,
      timestamp: new Date().toISOString()
    });
    return;
  }

  next();
};

export const validateBulkDelete = (
  req: Request, 
  res: Response, 
  next: NextFunction
): void => {
  const schema = Joi.object<BulkDeleteValidation>({
    paths: Joi.array().items(Joi.string().min(1)).min(1).required().messages({
      'array.min': 'At least one path is required',
      'any.required': 'Paths array is required'
    })
  });

  const { error } = schema.validate(req.body);
  if (error) {
    res.status(400).json({
      error: 'Bulk delete validation failed',
      details: error.details[0]?.message,
      timestamp: new Date().toISOString()
    });
    return;
  }

  next();
};

export const validateBulkMove = (
  req: Request, 
  res: Response, 
  next: NextFunction
): void => {
  const schema = Joi.object<BulkMoveValidation>({
    operations: Joi.array().items(
      Joi.object({
        fromPath: Joi.string().min(1).required(),
        toPath: Joi.string().min(1).required(),
        metadata: Joi.object().optional()
      })
    ).min(1).required().messages({
      'array.min': 'At least one operation is required',
      'any.required': 'Operations array is required'
    })
  });

  const { error } = schema.validate(req.body);
  if (error) {
    res.status(400).json({
      error: 'Bulk move validation failed',
      details: error.details[0]?.message,
      timestamp: new Date().toISOString()
    });
    return;
  }

  next();
};
