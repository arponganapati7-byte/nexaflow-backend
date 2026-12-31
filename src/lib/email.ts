import nodemailer from "nodemailer";
import type { Logger } from "./logger.js";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

export interface SmtpConfig {
  host: string;
  port: number;
  from: string;
}

export function createSmtpEmailSender(config: SmtpConfig, logger: Logger): EmailSender {
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: false,
  });

  return {
    async send(message) {
      try {
        await transport.sendMail({
          from: config.from,
          to: message.to,
          subject: message.subject,
          text: message.text,
        });
      } catch (error) {
        logger.error({ err: error, subject: message.subject }, "failed to send email");
      }
    },
  };
}

export function createMemoryEmailSender() {
  const outbox: EmailMessage[] = [];
  const sender: EmailSender = {
    send(message) {
      outbox.push(message);
      return Promise.resolve();
    },
  };
  return { sender, outbox };
}
