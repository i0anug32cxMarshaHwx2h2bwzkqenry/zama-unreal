// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import { FHE, euint32, ebool } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract ZamaUnrealFHE is SepoliaConfig {

    struct EncryptedNode {
        uint256 nodeId;
        euint32 encryptedInput;
        euint32 encryptedOutput;
        uint256 timestamp;
    }

    struct DecryptedNode {
        uint32 input;
        uint32 output;
        bool processed;
    }

    uint256 public nodeCount;
    mapping(uint256 => EncryptedNode) public encryptedNodes;
    mapping(uint256 => DecryptedNode) public decryptedNodes;

    mapping(string => euint32) private encryptedTypeCount;
    string[] private nodeTypes;

    mapping(uint256 => uint256) private requestToNodeId;

    event NodeSubmitted(uint256 indexed nodeId, uint256 timestamp);
    event DecryptionRequested(uint256 indexed nodeId);
    event NodeDecrypted(uint256 indexed nodeId);

    modifier onlyDesigner(uint256 nodeId) {
        _;
    }

    function submitEncryptedNode(euint32 encryptedInput, euint32 encryptedOutput) public {
        nodeCount += 1;
        uint256 newId = nodeCount;

        encryptedNodes[newId] = EncryptedNode({
            nodeId: newId,
            encryptedInput: encryptedInput,
            encryptedOutput: encryptedOutput,
            timestamp: block.timestamp
        });

        decryptedNodes[newId] = DecryptedNode({
            input: 0,
            output: 0,
            processed: false
        });

        emit NodeSubmitted(newId, block.timestamp);
    }

    function requestNodeDecryption(uint256 nodeId) public onlyDesigner(nodeId) {
        EncryptedNode storage node = encryptedNodes[nodeId];
        require(!decryptedNodes[nodeId].processed, "Already decrypted");

        bytes32[] memory ciphertexts = new bytes32[](2);
        ciphertexts[0] = FHE.toBytes32(node.encryptedInput);
        ciphertexts[1] = FHE.toBytes32(node.encryptedOutput);

        uint256 reqId = FHE.requestDecryption(ciphertexts, this.decryptNode.selector);
        requestToNodeId[reqId] = nodeId;

        emit DecryptionRequested(nodeId);
    }

    function decryptNode(uint256 requestId, bytes memory cleartexts, bytes memory proof) public {
        uint256 nodeId = requestToNodeId[requestId];
        require(nodeId != 0, "Invalid request");

        EncryptedNode storage eNode = encryptedNodes[nodeId];
        DecryptedNode storage dNode = decryptedNodes[nodeId];
        require(!dNode.processed, "Already decrypted");

        FHE.checkSignatures(requestId, cleartexts, proof);

        uint32[] memory results = abi.decode(cleartexts, (uint32[]));
        dNode.input = results[0];
        dNode.output = results[1];
        dNode.processed = true;

        emit NodeDecrypted(nodeId);
    }

    function getDecryptedNode(uint256 nodeId) public view returns (uint32 input, uint32 output, bool processed) {
        DecryptedNode storage n = decryptedNodes[nodeId];
        return (n.input, n.output, n.processed);
    }

    function incrementTypeCount(string memory nodeType) public {
        if (!FHE.isInitialized(encryptedTypeCount[nodeType])) {
            encryptedTypeCount[nodeType] = FHE.asEuint32(0);
            nodeTypes.push(nodeType);
        }
        encryptedTypeCount[nodeType] = FHE.add(encryptedTypeCount[nodeType], FHE.asEuint32(1));
    }

    function getEncryptedTypeCount(string memory nodeType) public view returns (euint32) {
        return encryptedTypeCount[nodeType];
    }

    function requestTypeCountDecryption(string memory nodeType) public {
        euint32 count = encryptedTypeCount[nodeType];
        require(FHE.isInitialized(count), "Type not found");

        bytes32[] memory ciphertexts = new bytes32[](1);
        ciphertexts[0] = FHE.toBytes32(count);

        uint256 reqId = FHE.requestDecryption(ciphertexts, this.decryptTypeCount.selector);
        requestToNodeId[reqId] = uint256(keccak256(abi.encodePacked(nodeType)));
    }

    function decryptTypeCount(uint256 requestId, bytes memory cleartexts, bytes memory proof) public {
        uint256 typeHash = requestToNodeId[requestId];
        string memory nodeType = getTypeFromHash(typeHash);

        FHE.checkSignatures(requestId, cleartexts, proof);

        uint32 count = abi.decode(cleartexts, (uint32));
    }

    function getTypeFromHash(uint256 hash) private view returns (string memory) {
        for (uint i = 0; i < nodeTypes.length; i++) {
            if (uint256(keccak256(abi.encodePacked(nodeTypes[i]))) == hash) {
                return nodeTypes[i];
            }
        }
        revert("Type not found");
    }
}
