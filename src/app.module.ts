import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { MeetingsController } from './meetings/meetings.controller';
import { MeetingsService } from './meetings/meetings.service';
import { JitsiTokenService } from './meetings/jitsi-token.service';
import { TranscriptionController, TranscriptionService } from './transcription/transcription.controller';
import { PrismaService } from './prisma/prisma.service';

@Module({
  imports: [],
  controllers: [AppController, MeetingsController, TranscriptionController],
  providers: [AppService, MeetingsService, JitsiTokenService, TranscriptionService, PrismaService],
})
export class AppModule {}
