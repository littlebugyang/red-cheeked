import winston from 'winston';
import type { LogLevel } from '../types/index.js';

let logger: winston.Logger | null = null;

/**
 * Initialize logger
 */
export function initLogger(level: LogLevel = 'info'): winston.Logger {
  logger = winston.createLogger({
    level,
    format: winston.format.combine(
      winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      winston.format.printf(({ level, message, timestamp }) => {
        return `[${timestamp}] ${level.toUpperCase()}: ${message}`;
      }),
    ),
    transports: [new winston.transports.Console()],
  });
  
  return logger;
}

/**
 * Get logger instance
 */
export function getLogger(): winston.Logger {
  if (!logger) {
    logger = initLogger();
  }
  return logger;
}

export default { initLogger, getLogger };
