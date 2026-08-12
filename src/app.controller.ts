import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service';

@ApiTags('Health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('health')
  @ApiOperation({ summary: 'Health check' })
  health() {
    return { message: 'Health check ok', data: { status: 'ok' } };
  }
  @Get('')
  @ApiOperation({ summary: 'Test' })
  hello() {
    return this.appService.getHello();
  }
}
