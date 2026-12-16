//SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/introspection/ERC165.sol";
import "./IParticipantRegistry.sol";

contract BatchCustody is ERC165 {
    IParticipantRegistry public participantRegistry;

    enum Status {
        None, // batch does not exist
        Claimed, // held by the custodian after pickup or receipt, not listed, no pending handover
        Listed, // posted for open transporter pickup
        PendingHandover, // named handover initiated, awaiting confirmReceipt
        Reserved
    }

    enum Stage {
        Farm, // batch created, not yet at a mill
        Mill, // received and processed at mill
        Storage, // received at storage facility
        Exporter, // received by exporter
        Importer, // received by importer
        Retailer // received by retailer — terminal stage
    }

    struct Batch {
        Status status;
        Stage stage;
        address custodian;
        address pendingTarget; // only meaningful when status == PendingHandover
    }

    mapping(string => Batch) public batches;
    // The active destination is chain state; the database only indexes the
    // corresponding listing and transport transactions for coordination.
    mapping(string => address) public destinations;
    mapping(string => address) public reservedBy;
    mapping(string => uint256) public reservedUntil;
    mapping(string => mapping(address => uint8)) private _blockedAtStage;

    uint256 public constant RESERVATION_TTL = 48 hours;

    event BatchCreated(
        string indexed batchId, address indexed farmer, address indexed destinationAddress, bytes32 harvestDataHash
    );
    event BatchListed(
        string indexed batchId, address indexed custodian, address indexed destinationAddress, bytes32 outgoingDataHash
    );
    event BatchReserved(string indexed batchId, address indexed transporter, uint256 reservedUntil);
    event ReservationReleased(string indexed batchId, address indexed transporter, address indexed releasedBy);
    event BatchClaimed(string indexed batchId, address indexed transporter, bytes32 intakeDataHash);
    event HandoverInitiated(
        string indexed batchId,
        address indexed currentCustodian,
        address indexed targetAddress,
        bytes32 outgoingDataHash
    );
    event ReceiptConfirmed(string indexed batchId, address indexed newCustodian, bytes32 intakeDataHash);
    event RegistryChanged(address indexed previousRegistry, address indexed newRegistry);

    modifier hasDataHash(bytes32 dataHash) {
        require(dataHash != bytes32(0), "BatchCustody: data hash is empty");
        _;
    }

    function createBatch(string memory batchId, address destinationAddress, bytes32 harvestDataHash)
        external
        hasDataHash(harvestDataHash)
    {
        require(
            participantRegistry.hasRole(participantRegistry.FARMER_ROLE(), msg.sender),
            "BatchCustody: caller is not a farmer"
        );
        require(batches[batchId].status == Status.None, "BatchCustody: batch already exists");
        require(
            participantRegistry.hasRole(participantRegistry.MILL_ROLE(), destinationAddress),
            "BatchCustody: destination is not a mill"
        );

        batches[batchId] =
            Batch({status: Status.Listed, stage: Stage.Farm, custodian: msg.sender, pendingTarget: address(0)});
        destinations[batchId] = destinationAddress;

        emit BatchCreated(batchId, msg.sender, destinationAddress, harvestDataHash);
    }

    function postForPickup(string memory batchId, address destinationAddress, bytes32 outgoingDataHash)
        external
        hasDataHash(outgoingDataHash)
    {
        require(batches[batchId].status != Status.None, "BatchCustody: batch not found");
        require(batches[batchId].custodian == msg.sender, "BatchCustody: caller is not current custodian");
        require(batches[batchId].status == Status.Claimed, "BatchCustody: batch not in a listable state");
        require(batches[batchId].stage != Stage.Retailer, "BatchCustody: batch already at final stage");
        require(batches[batchId].stage != Stage.Farm, "BatchCustody: farm pickup is set during batch creation");
        require(
            participantRegistry.hasRole(_stageRole(batches[batchId].stage), msg.sender),
            "BatchCustody: caller does not hold the current stage role"
        );
        require(destinations[batchId] == address(0), "BatchCustody: batch is in transit");
        require(
            participantRegistry.hasRole(_nextStageRole(batches[batchId].stage), destinationAddress),
            "BatchCustody: destination is not the next stage"
        );
        batches[batchId].status = Status.Listed;
        destinations[batchId] = destinationAddress;

        emit BatchListed(batchId, msg.sender, destinationAddress, outgoingDataHash);
    }

    function reserveBatch(string memory batchId) external {
        require(
            participantRegistry.hasRole(participantRegistry.TRANSPORTER_ROLE(), msg.sender),
            "BatchCustody: caller is not a transporter"
        );
        if (_reservationExpired(batchId)) {
            address previous = reservedBy[batchId];
            _blockAtCurrentStage(batchId, previous);
            batches[batchId].status = Status.Listed;
            emit ReservationReleased(batchId, previous, msg.sender);
        }
        require(batches[batchId].status == Status.Listed, "BatchCustody: batch not listed for pickup");
        require(!_blockedNow(batchId, msg.sender), "BatchCustody: transporter already gave up this batch");
        uint256 deadline = block.timestamp + RESERVATION_TTL;
        batches[batchId].status = Status.Reserved;
        reservedBy[batchId] = msg.sender;
        reservedUntil[batchId] = deadline;

        emit BatchReserved(batchId, msg.sender, deadline);
    }

    function releaseBatch(string memory batchId) external {
        require(batches[batchId].status == Status.Reserved, "BatchCustody: batch not reserved");
        address transporter = reservedBy[batchId];
        require(msg.sender == transporter, "BatchCustody: caller cannot release this reservation");
        _blockAtCurrentStage(batchId, transporter);
        batches[batchId].status = Status.Listed;
        reservedBy[batchId] = address(0);
        reservedUntil[batchId] = 0;

        emit ReservationReleased(batchId, transporter, msg.sender);
    }

    function claimBatch(string memory batchId, bytes32 intakeDataHash) external hasDataHash(intakeDataHash) {
        require(
            participantRegistry.hasRole(participantRegistry.TRANSPORTER_ROLE(), msg.sender),
            "BatchCustody: caller is not a transporter"
        );
        require(batches[batchId].status == Status.Reserved, "BatchCustody: batch not reserved for pickup");
        require(reservedBy[batchId] == msg.sender, "BatchCustody: batch reserved by another transporter");
        require(!_reservationExpired(batchId), "BatchCustody: reservation expired");
        batches[batchId].status = Status.Claimed;
        batches[batchId].custodian = msg.sender;
        reservedBy[batchId] = address(0);
        reservedUntil[batchId] = 0;

        emit BatchClaimed(batchId, msg.sender, intakeDataHash);
    }

    function isReservationBlocked(string memory batchId, address transporter) external view returns (bool) {
        return _blockedNow(batchId, transporter) || (_reservationExpired(batchId) && reservedBy[batchId] == transporter);
    }

    function _blockAtCurrentStage(string memory batchId, address transporter) internal {
        _blockedAtStage[batchId][transporter] = uint8(batches[batchId].stage) + 1;
    }

    function _blockedNow(string memory batchId, address transporter) internal view returns (bool) {
        return _blockedAtStage[batchId][transporter] == uint8(batches[batchId].stage) + 1;
    }

    function _reservationExpired(string memory batchId) internal view returns (bool) {
        return batches[batchId].status == Status.Reserved && block.timestamp >= reservedUntil[batchId];
    }

    function _stageRole(Stage current) internal view returns (bytes32) {
        if (current == Stage.Mill) return participantRegistry.MILL_ROLE();
        if (current == Stage.Storage) return participantRegistry.STORAGE_ROLE();
        if (current == Stage.Exporter) return participantRegistry.EXPORTER_ROLE();
        if (current == Stage.Importer) return participantRegistry.IMPORTER_ROLE();
        revert("BatchCustody: no listing role for this stage");
    }

    function _nextStageRole(Stage current) internal view returns (bytes32) {
        if (current == Stage.Farm) return participantRegistry.MILL_ROLE();
        if (current == Stage.Mill) return participantRegistry.STORAGE_ROLE();
        if (current == Stage.Storage) {
            return participantRegistry.EXPORTER_ROLE();
        }
        if (current == Stage.Exporter) {
            return participantRegistry.IMPORTER_ROLE();
        }
        if (current == Stage.Importer) {
            return participantRegistry.RETAILER_ROLE();
        }
        revert("BatchCustody: no stage after retailer");
    }

    function initiateHandover(string memory batchId, address targetAddress, bytes32 outgoingDataHash)
        external
        hasDataHash(outgoingDataHash)
    {
        require(batches[batchId].status != Status.None, "BatchCustody: batch not found");
        require(batches[batchId].custodian == msg.sender, "BatchCustody: caller is not current custodian");
        require(
            participantRegistry.hasRole(participantRegistry.TRANSPORTER_ROLE(), msg.sender),
            "BatchCustody: caller is not a transporter"
        );
        require(batches[batchId].status == Status.Claimed, "BatchCustody: batch not in a handover-ready state");
        require(
            participantRegistry.hasRole(_nextStageRole(batches[batchId].stage), targetAddress),
            "BatchCustody: target is not the next stage"
        );
        require(destinations[batchId] == targetAddress, "BatchCustody: target does not match active destination");

        batches[batchId].status = Status.PendingHandover;
        batches[batchId].pendingTarget = targetAddress;

        emit HandoverInitiated(batchId, msg.sender, targetAddress, outgoingDataHash);
    }

    function confirmReceipt(string memory batchId, bytes32 intakeDataHash) external hasDataHash(intakeDataHash) {
        require(batches[batchId].status == Status.PendingHandover, "BatchCustody: batch not pending handover");
        require(batches[batchId].pendingTarget == msg.sender, "BatchCustody: caller is not the pending target");

        batches[batchId].status = Status.Claimed;
        batches[batchId].custodian = msg.sender;
        batches[batchId].pendingTarget = address(0);
        batches[batchId].stage = Stage(uint8(batches[batchId].stage) + 1);
        destinations[batchId] = address(0);

        emit ReceiptConfirmed(batchId, msg.sender, intakeDataHash);
    }

    function setRegistry(address newRegistry) external {
        require(participantRegistry.owner() == msg.sender, "BatchCustody: caller is not the registry owner");
        require(newRegistry != address(0), "BatchCustody: registry is the zero address");
        require(
            IParticipantRegistry(newRegistry).owner() == msg.sender, "BatchCustody: new registry has a different owner"
        );
        emit RegistryChanged(address(participantRegistry), newRegistry);
        participantRegistry = IParticipantRegistry(newRegistry);
    }

    constructor(address registryAddress) {
        participantRegistry = IParticipantRegistry(registryAddress);
    }
}
