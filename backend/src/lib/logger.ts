import pino from 'pino';

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  serializers: { err: pino.stdSerializers.err },
  transport: process.env.NODE_ENV !== 'production'
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss Z',
          ignore: 'pid,hostname',
        },
      }
    : undefined,
});

type RequestContext = {
  requestId?: string;
  method: string;
  path: string;
};

export const getRequestLogger = (
  req: Request,
  extra?: Record<string, unknown>
) => {
  const context: RequestContext = {
    requestId: req.headers.get('x-request-id') || undefined,
    method: req.method,
    path: new URL(req.url).pathname,
  };

  return logger.child({ ...context, ...(extra || {}) });
};
