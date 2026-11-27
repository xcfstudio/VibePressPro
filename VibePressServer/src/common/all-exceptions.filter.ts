import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

/** 业务异常类 */
export class BizException extends HttpException {
  constructor(
    public readonly bizCode: number,
    message: string,
    status: HttpStatus = HttpStatus.BAD_REQUEST,
  ) {
    super(message, status);
  }
}

/** 全局异常过滤器：捕获所有异常，统一返回结构，脱敏敏感信息 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();
    const requestId = (req as any).requestId || '-';

    let httpStatus = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 1000;
    let msg = '服务器内部错误';

    if (exception instanceof BizException) {
      httpStatus = exception.getStatus();
      code = exception.bizCode;
      msg = exception.message;
    } else if (exception instanceof HttpException) {
      httpStatus = exception.getStatus();
      const resp = exception.getResponse() as any;
      msg = typeof resp === 'string' ? resp : resp.message || exception.message;
      if (Array.isArray(msg)) msg = msg.join('; ');
      code = this.mapHttpCode(httpStatus);
    } else if (exception instanceof Error) {
      this.logger.error(
        `[${requestId}] ${req.method} ${req.url} :: ${exception.message}`,
        exception.stack,
      );
    } else {
      this.logger.error(`[${requestId}] 未知异常: ${JSON.stringify(exception)}`);
    }

    if (httpStatus >= 500) {
      this.logger.error(`[${requestId}] ${req.method} ${req.url} -> ${httpStatus} ${msg}`);
    } else {
      this.logger.warn(`[${requestId}] ${req.method} ${req.url} -> ${httpStatus} ${msg}`);
    }

    res.status(httpStatus).json({
      code,
      msg,
      data: null,
      timestamp: Date.now(),
    });
  }

  private mapHttpCode(status: number): number {
    const map: Record<number, number> = {
      400: 1001,
      401: 2001,
      403: 3001,
      404: 1004,
      409: 1009,
      422: 1001,
      429: 1009,
    };
    return map[status] || 1000;
  }
}