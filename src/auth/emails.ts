export interface EmailContent {
  subject: string;
  text: string;
}

export function verificationEmail(name: string, url: string): EmailContent {
  return {
    subject: "Verify your NexaFlow email address",
    text: [
      `Hi ${name},`,
      "",
      "Confirm your email address to finish setting up your NexaFlow account:",
      "",
      url,
      "",
      "If you did not create an account, you can ignore this message.",
      "",
    ].join("\n"),
  };
}

export function passwordResetEmail(name: string, url: string): EmailContent {
  return {
    subject: "Reset your NexaFlow password",
    text: [
      `Hi ${name},`,
      "",
      "Use this link to choose a new password. It expires in one hour and works once:",
      "",
      url,
      "",
      "If you did not ask for this, you can ignore this message. Your password stays the same.",
      "",
    ].join("\n"),
  };
}
