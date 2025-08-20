-- CreateTable
CREATE TABLE "public"."votes" (
    "id" TEXT NOT NULL,
    "electionId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "voterId" TEXT NOT NULL,
    "txHash" TEXT,
    "blockNumber" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "votes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "votes_electionId_idx" ON "public"."votes"("electionId");

-- CreateIndex
CREATE INDEX "votes_candidateId_idx" ON "public"."votes"("candidateId");

-- CreateIndex
CREATE INDEX "votes_txHash_idx" ON "public"."votes"("txHash");

-- CreateIndex
CREATE UNIQUE INDEX "votes_electionId_voterId_key" ON "public"."votes"("electionId", "voterId");

-- AddForeignKey
ALTER TABLE "public"."votes" ADD CONSTRAINT "votes_voterId_fkey" FOREIGN KEY ("voterId") REFERENCES "public"."voters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."votes" ADD CONSTRAINT "votes_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "public"."candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
