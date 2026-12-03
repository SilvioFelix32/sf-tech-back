import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Response } from 'express';
import { Logger } from '../../shared/logger/logger.service';

@Catch()
@Injectable()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const errorResponse = exception.getResponse();

      const message = this.errorMessage(errorResponse);
      const cause = this.errorCause(errorResponse);

      const errorBody = {
        statusCode: status,
        cause,
        message,
      };

      this.logger.error(`GlobalExceptionFilter.catch() - HttpException captured`, {
        error:
          exception instanceof Error ? exception : new Error(String(exception)),
        metadata: errorBody,
      });
      return response.status(status).json(errorBody);
    }

    this.logger.error(
      `GlobalExceptionFilter.catch() - Unhandled exception captured`,
      {
        error:
          exception instanceof Error ? exception : new Error(String(exception)),
      },
    );

    return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    });
  }

  private errorMessage(error: unknown): string {
    return (
      (error as { message: string }).message ||
      (error as Error).message ||
      'An error occurred'
    );
  }

  private errorCause(error: unknown): string {
    const errorName =
      (error as { name?: string; error?: string }).name ||
      (error as { error?: string }).error ||
      'UnknownError';

    const causeMap: Record<string, string> = {
      Unauthorized: 'UnauthorizedException',
      'Not Found': 'NotFoundException',
      NotFound: 'NotFoundException',
      Conflict: 'ConflictException',
      'Bad Request': 'BadRequestException',
      Forbidden: 'ForbiddenException',
      Gone: 'GoneException',
    };

    for (const key in causeMap) {
      if (new RegExp(key, 'i').test(errorName)) {
        return causeMap[key] ?? 'InternalServerErrorException';
      }
    }
    return 'InternalServerErrorException';
  }
}
