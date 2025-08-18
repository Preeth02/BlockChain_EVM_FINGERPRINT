-- CreateEnum
CREATE TYPE "public"."ElectionStatus" AS ENUM ('UPCOMING', 'ONGOING', 'COMPLETED');

-- CreateTable
CREATE TABLE "public"."voters" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "voterIdentifier" TEXT,
    "passwordHash" TEXT,
    "fingerprintHash" TEXT,
    "location" TEXT,
    "isRegistered" BOOLEAN NOT NULL DEFAULT true,
    "hasVoted" BOOLEAN NOT NULL DEFAULT false,
    "registeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."candidates" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "party" TEXT,
    "manifesto" TEXT,
    "photoUrl" TEXT,
    "electionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "candidates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."elections" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "status" "public"."ElectionStatus" NOT NULL DEFAULT 'UPCOMING',
    "blockchainRef" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "elections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "voters_email_key" ON "public"."voters"("email");

-- CreateIndex
CREATE UNIQUE INDEX "voters_phone_key" ON "public"."voters"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "voters_voterIdentifier_key" ON "public"."voters"("voterIdentifier");

-- CreateIndex
CREATE INDEX "candidates_electionId_idx" ON "public"."candidates"("electionId");

-- CreateIndex
CREATE INDEX "elections_startAt_endAt_idx" ON "public"."elections"("startAt", "endAt");

-- AddForeignKey
ALTER TABLE "public"."candidates" ADD CONSTRAINT "candidates_electionId_fkey" FOREIGN KEY ("electionId") REFERENCES "public"."elections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
