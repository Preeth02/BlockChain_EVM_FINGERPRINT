// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract VotingContract {
    struct Vote {
        string electionId;
        string candidateId;
        string voterId;
        uint256 timestamp;
        string constituency;
        bytes32 voteHash;
    }

    struct Election {
        string id;
        string title;
        bool isActive;
        uint256 startTime;
        uint256 endTime;
        string[] constituencies;
    }

    mapping(string => Election) public elections;
    mapping(string => Vote[]) public electionVotes;
    mapping(string => mapping(string => bool)) public hasVoted;
    mapping(string => mapping(string => uint256)) public candidateVotes;
    mapping(string => mapping(string => mapping(string => uint256))) public constituencyResults;
    
    address public owner;
    uint256 public totalElections;
    uint256 public totalVotes;

    event VoteCast(
        string indexed electionId,
        string indexed candidateId,
        string indexed voterId,
        string constituency,
        uint256 timestamp,
        bytes32 voteHash
    );
    
    event ElectionCreated(
        string indexed electionId,
        string title,
        uint256 startTime,
        uint256 endTime
    );

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this function");
        _;
    }

    modifier electionExists(string memory electionId) {
        require(bytes(elections[electionId].id).length > 0, "Election does not exist");
        _;
    }

    modifier electionActive(string memory electionId) {
        require(elections[electionId].isActive, "Election is not active");
        require(block.timestamp >= elections[electionId].startTime, "Election has not started");
        require(block.timestamp <= elections[electionId].endTime, "Election has ended");
        _;
    }

    constructor() {
        owner = msg.sender;
        totalElections = 0;
        totalVotes = 0;
    }

    function createElection(
        string memory electionId,
        string memory title,
        uint256 startTime,
        uint256 endTime,
        string[] memory constituencies
    ) public onlyOwner {
        require(bytes(elections[electionId].id).length == 0, "Election already exists");
        
        elections[electionId] = Election({
            id: electionId,
            title: title,
            isActive: true,
            startTime: startTime,
            endTime: endTime,
            constituencies: constituencies
        });
        
        totalElections++;
        emit ElectionCreated(electionId, title, startTime, endTime);
    }

    function castVote(
        string memory electionId,
        string memory candidateId,
        string memory voterId,
        string memory constituency
    ) public electionExists(electionId) electionActive(electionId) {
        require(!hasVoted[electionId][voterId], "Voter has already voted in this election");
        
        bytes32 voteHash = keccak256(abi.encodePacked(electionId, candidateId, voterId, block.timestamp));
        
        Vote memory newVote = Vote({
            electionId: electionId,
            candidateId: candidateId,
            voterId: voterId,
            timestamp: block.timestamp,
            constituency: constituency,
            voteHash: voteHash
        });

        electionVotes[electionId].push(newVote);
        hasVoted[electionId][voterId] = true;
        candidateVotes[electionId][candidateId]++;
        constituencyResults[electionId][constituency][candidateId]++;
        totalVotes++;

        emit VoteCast(electionId, candidateId, voterId, constituency, block.timestamp, voteHash);
    }

    function getElectionResults(string memory electionId) 
        public view electionExists(electionId) returns (Vote[] memory) {
        return electionVotes[electionId];
    }

    function getCandidateVotes(string memory electionId, string memory candidateId) 
        public view electionExists(electionId) returns (uint256) {
        return candidateVotes[electionId][candidateId];
    }

    function getConstituencyResults(
        string memory electionId, 
        string memory constituency, 
        string memory candidateId
    ) public view electionExists(electionId) returns (uint256) {
        return constituencyResults[electionId][constituency][candidateId];
    }

    function getTotalVotes(string memory electionId) 
        public view electionExists(electionId) returns (uint256) {
        return electionVotes[electionId].length;
    }

    function getElectionConstituencies(string memory electionId) 
        public view electionExists(electionId) returns (string[] memory) {
        return elections[electionId].constituencies;
    }

    function endElection(string memory electionId) 
        public onlyOwner electionExists(electionId) {
        elections[electionId].isActive = false;
    }

    function getBlockchainStats() public view returns (uint256, uint256) {
        return (totalElections, totalVotes);
    }
}