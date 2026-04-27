// Prisma 싱글톤 인스턴스
// 모든 파일에서 이 인스턴스를 공유하여 메모리 절약

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
});

// 프로세스 종료 시 연결 정리
process.on('beforeExit', async () => {
  await prisma.$disconnect();
});

module.exports = prisma;
