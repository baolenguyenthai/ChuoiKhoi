// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract DecentralizedVoting {
    struct VotingTopic {
        uint256 id;
        string title;
        string description;
        address creator;
        uint256 createdAt;
        string[] options;
        bool active;
        uint256 totalVotes;
    }

    struct Vote {
        address voter;
        uint256 topicId;
        uint256 optionIndex;
        uint256 timestamp;
    }

    VotingTopic[] public topics;
    mapping(uint256 => Vote[]) public topicVotes;
    mapping(uint256 => mapping(address => bool)) public hasVoted;
    mapping(address => uint256[]) public userVotedTopics;

    event TopicCreated(uint256 indexed topicId, address indexed creator, string title, uint256 timestamp);
    event VoteCasted(uint256 indexed topicId, address indexed voter, uint256 optionIndex, uint256 timestamp);
    event TopicClosed(uint256 indexed topicId, uint256 timestamp);

    function createTopic(string memory _title, string memory _description, string[] memory _options) public returns (uint256) {
        require(_options.length >= 2, "At least 2 options required");
        require(bytes(_title).length > 0, "Title cannot be empty");

        uint256 topicId = topics.length;
        VotingTopic memory newTopic = VotingTopic({
            id: topicId,
            title: _title,
            description: _description,
            creator: msg.sender,
            createdAt: block.timestamp,
            options: _options,
            active: true,
            totalVotes: 0
        });

        topics.push(newTopic);
        emit TopicCreated(topicId, msg.sender, _title, block.timestamp);
        return topicId;
    }

    function vote(uint256 _topicId, uint256 _optionIndex) public {
        require(_topicId < topics.length, "Topic does not exist");
        require(topics[_topicId].active, "Topic is not active");
        require(!hasVoted[_topicId][msg.sender], "User has already voted");
        require(_optionIndex < topics[_topicId].options.length, "Invalid option index");

        hasVoted[_topicId][msg.sender] = true;
        userVotedTopics[msg.sender].push(_topicId);
        topics[_topicId].totalVotes++;

        Vote memory newVote = Vote({
            voter: msg.sender,
            topicId: _topicId,
            optionIndex: _optionIndex,
            timestamp: block.timestamp
        });

        topicVotes[_topicId].push(newVote);
        emit VoteCasted(_topicId, msg.sender, _optionIndex, block.timestamp);
    }

    function closeTopic(uint256 _topicId) public {
        require(_topicId < topics.length, "Topic does not exist");
        require(topics[_topicId].creator == msg.sender, "Only creator can close topic");
        require(topics[_topicId].active, "Topic is already closed");

        topics[_topicId].active = false;
        emit TopicClosed(_topicId, block.timestamp);
    }

    function getTopic(uint256 _topicId) public view returns (VotingTopic memory) {
        require(_topicId < topics.length, "Topic does not exist");
        return topics[_topicId];
    }

    function getTopicOptions(uint256 _topicId) public view returns (string[] memory) {
        require(_topicId < topics.length, "Topic does not exist");
        return topics[_topicId].options;
    }

    function getTopicVotes(uint256 _topicId) public view returns (Vote[] memory) {
        require(_topicId < topics.length, "Topic does not exist");
        return topicVotes[_topicId];
    }

    function getVoteCounts(uint256 _topicId) public view returns (uint256[] memory) {
        require(_topicId < topics.length, "Topic does not exist");
        uint256[] memory counts = new uint256[](topics[_topicId].options.length);
        for (uint256 i = 0; i < topicVotes[_topicId].length; i++) {
            counts[topicVotes[_topicId][i].optionIndex]++;
        }
        return counts;
    }

    function hasUserVoted(uint256 _topicId, address _voter) public view returns (bool) {
        return hasVoted[_topicId][_voter];
    }

    function getUserVotedTopics(address _voter) public view returns (uint256[] memory) {
        return userVotedTopics[_voter];
    }

    function getTotalTopics() public view returns (uint256) {
        return topics.length;
    }

    function getTotalVotes() public view returns (uint256) {
        uint256 total = 0;
        for (uint256 i = 0; i < topics.length; i++) {
            total += topics[i].totalVotes;
        }
        return total;
    }
}