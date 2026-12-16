// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {ParticipantRegistry} from "../src/ParticipantRegistry.sol";
import {BatchCustody} from "../src/BatchCustody.sol";

contract BatchCustodyTest is Test {
    ParticipantRegistry registry;
    BatchCustody custody;

    address admin = address(0xA11CE);
    address farmer = address(0xF1);
    address transporter1 = address(0x71);
    address transporter2 = address(0x72);
    address mill = address(0xE1);
    address storageFacility = address(0x51);
    address exporter = address(0xE2);
    address importer = address(0x12);
    address retailer = address(0x1E);

    function setUp() public {
        vm.prank(admin);
        registry = new ParticipantRegistry(admin);

        custody = new BatchCustody(address(registry));

        vm.startPrank(admin);
        registry.registerParticipant(farmer, registry.FARMER_ROLE());
        registry.registerParticipant(transporter1, registry.TRANSPORTER_ROLE());
        registry.registerParticipant(transporter2, registry.TRANSPORTER_ROLE());
        registry.registerParticipant(mill, registry.MILL_ROLE());
        registry.registerParticipant(storageFacility, registry.STORAGE_ROLE());
        registry.registerParticipant(exporter, registry.EXPORTER_ROLE());
        registry.registerParticipant(importer, registry.IMPORTER_ROLE());
        registry.registerParticipant(retailer, registry.RETAILER_ROLE());
        vm.stopPrank();
    }

    function test_CreateBatch_Success() public {
        bytes32 harvestHash = keccak256("harvest-data-1"); // Stand-in for a hash the backend would compute from real farm_records data; contract only stores it opaquely

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, harvestHash);

        (BatchCustody.Status status, BatchCustody.Stage stage, address custodian, address pendingTarget) =
            custody.batches("BATCH-001");

        assertEq(uint8(status), uint8(BatchCustody.Status.Listed));
        assertEq(uint8(stage), uint8(BatchCustody.Stage.Farm));
        assertEq(custodian, farmer);
        assertEq(pendingTarget, address(0));
    }

    function test_CreateBatch_RevertsIfNotFarmer() public {
        bytes32 harvestHash = keccak256("harvest-data-1");

        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: caller is not a farmer");
        custody.createBatch("BATCH-001", mill, harvestHash);
    }

    function test_CreateBatch_RevertsIfBatchIdAlreadyExists() public {
        bytes32 harvestHash = keccak256("harvest-data-1");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, harvestHash);

        vm.prank(farmer);
        vm.expectRevert("BatchCustody: batch already exists");
        custody.createBatch("BATCH-001", mill, harvestHash);
    }

    function test_CreateBatch_RevertsIfDestinationIsNotMill() public {
        vm.prank(farmer);
        vm.expectRevert("BatchCustody: destination is not a mill");
        custody.createBatch("BATCH-001", exporter, keccak256("harvest-data-1"));
    }

    function test_CreateBatch_EmitsEvent() public {
        bytes32 harvestHash = keccak256("harvest-data-1");

        vm.expectEmit(true, true, true, true);
        emit BatchCustody.BatchCreated("BATCH-001", farmer, mill, harvestHash);

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, harvestHash);
    }

    function test_PostForPickup_Success() public {
        bytes32 harvestHash = keccak256("harvest-data-1");
        bytes32 outgoingHash = keccak256("outgoing-data-1");

        _walkToMill("BATCH-001", harvestHash);

        vm.prank(mill);
        custody.postForPickup("BATCH-001", storageFacility, outgoingHash);

        (BatchCustody.Status status, BatchCustody.Stage stage, address custodianAddr, address pendingTarget) =
            custody.batches("BATCH-001");

        assertEq(uint8(status), uint8(BatchCustody.Status.Listed));
        assertEq(uint8(stage), uint8(BatchCustody.Stage.Mill));
        assertEq(custodianAddr, mill);
        assertEq(pendingTarget, address(0));
    }

    function test_PostForPickup_EmitsSelectedDestination() public {
        bytes32 h = keccak256("data");
        _walkToMill("BATCH-001", h);

        vm.expectEmit(true, true, true, true);
        emit BatchCustody.BatchListed("BATCH-001", mill, storageFacility, h);

        vm.prank(mill);
        custody.postForPickup("BATCH-001", storageFacility, h);
    }

    function test_PostForPickup_RevertsIfDestinationIsNotNextStage() public {
        bytes32 h = keccak256("data");
        _walkToMill("BATCH-001", h);

        vm.prank(mill);
        vm.expectRevert("BatchCustody: destination is not the next stage");
        custody.postForPickup("BATCH-001", exporter, h);
    }

    function test_PostForPickup_CannotReopenFarmPickupAfterClaim() public {
        bytes32 h = keccak256("data");
        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        _claim("BATCH-001", transporter1, h);

        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: farm pickup is set during batch creation");
        custody.postForPickup("BATCH-001", mill, h);
    }

    function test_PostForPickup_RevertsIfNotCustodian() public {
        bytes32 harvestHash = keccak256("harvest-data-1");
        bytes32 outgoingHash = keccak256("outgoing-data-1");

        _walkToMill("BATCH-001", harvestHash);
        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: caller is not current custodian");
        custody.postForPickup("BATCH-001", storageFacility, outgoingHash);
    }

    function test_PostForPickup_RevertsIfNotFound() public {
        bytes32 outgoingHash = keccak256("outgoing-data-1");

        vm.prank(farmer);
        vm.expectRevert("BatchCustody: batch not found");
        custody.postForPickup("BATCH-DOES-NOT-EXIST", mill, outgoingHash);
    }

    function test_PostForPickup_RevertsIfAlreadyListed() public {
        bytes32 harvestHash = keccak256("harvest-data-1");
        bytes32 outgoingHash = keccak256("outgoing-data-1");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, harvestHash);
        vm.prank(farmer);
        vm.expectRevert("BatchCustody: batch not in a listable state");
        custody.postForPickup("BATCH-001", storageFacility, outgoingHash);
    }

    function test_PostForPickup_RevertsIfAtFinalStage() public {
        bytes32 h = keccak256("data");
        _walkToRetailer("BATCH-001", h);

        vm.prank(retailer);
        vm.expectRevert("BatchCustody: batch already at final stage");
        custody.postForPickup("BATCH-001", mill, h);
    }

    function test_Retailer_CannotPostForPickup() public {
        bytes32 h = keccak256("data");
        _walkToRetailer("BATCH-001", h);

        vm.prank(retailer);
        vm.expectRevert("BatchCustody: batch already at final stage");
        custody.postForPickup("BATCH-001", mill, h);
    }

    function _walkToRetailer(string memory batchId, bytes32 h) internal {
        vm.prank(farmer);
        custody.createBatch(batchId, mill, h);
        _claim(batchId, transporter1, h);
        vm.prank(transporter1);
        custody.initiateHandover(batchId, mill, h);
        vm.prank(mill);
        custody.confirmReceipt(batchId, h);

        vm.prank(mill);
        custody.postForPickup(batchId, storageFacility, h);
        _claim(batchId, transporter1, h);
        vm.prank(transporter1);
        custody.initiateHandover(batchId, storageFacility, h);
        vm.prank(storageFacility);
        custody.confirmReceipt(batchId, h);

        vm.prank(storageFacility);
        custody.postForPickup(batchId, exporter, h);
        _claim(batchId, transporter1, h);
        vm.prank(transporter1);
        custody.initiateHandover(batchId, exporter, h);
        vm.prank(exporter);
        custody.confirmReceipt(batchId, h);

        vm.prank(exporter);
        custody.postForPickup(batchId, importer, h);
        _claim(batchId, transporter1, h);
        vm.prank(transporter1);
        custody.initiateHandover(batchId, importer, h);
        vm.prank(importer);
        custody.confirmReceipt(batchId, h);

        vm.prank(importer);
        custody.postForPickup(batchId, retailer, h);
        _claim(batchId, transporter1, h);
        vm.prank(transporter1);
        custody.initiateHandover(batchId, retailer, h);
        vm.prank(retailer);
        custody.confirmReceipt(batchId, h);
    }

    function _walkToMill(string memory batchId, bytes32 h) internal {
        vm.prank(farmer);
        custody.createBatch(batchId, mill, h);
        _claim(batchId, transporter1, h);
        vm.prank(transporter1);
        custody.initiateHandover(batchId, mill, h);
        vm.prank(mill);
        custody.confirmReceipt(batchId, h);
    }

    function test_ClaimBatch_Success() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);

        _claim("BATCH-001", transporter1, h);

        (BatchCustody.Status status, BatchCustody.Stage stage, address custodianAddr, address pendingTarget) =
            custody.batches("BATCH-001");

        assertEq(uint8(status), uint8(BatchCustody.Status.Claimed));
        assertEq(uint8(stage), uint8(BatchCustody.Stage.Farm));
        assertEq(custodianAddr, transporter1);
        assertEq(pendingTarget, address(0));
        assertEq(custody.reservedBy("BATCH-001"), address(0));
    }

    function test_ClaimBatch_EmitsEvent() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        vm.prank(transporter1);
        custody.reserveBatch("BATCH-001");

        vm.expectEmit(true, true, false, true);
        emit BatchCustody.BatchClaimed("BATCH-001", transporter1, h);

        vm.prank(transporter1);
        custody.claimBatch("BATCH-001", h);
    }

    function test_ClaimBatch_RevertsIfNotTransporter() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);

        vm.prank(mill);
        vm.expectRevert("BatchCustody: caller is not a transporter");
        custody.claimBatch("BATCH-001", h);
    }

    function test_ClaimBatch_RevertsIfNeverReserved() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);

        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: batch not reserved for pickup");
        custody.claimBatch("BATCH-001", h);
    }

    function test_ClaimBatch_RevertsIfReservedByAnotherTransporter() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        vm.prank(transporter1);
        custody.reserveBatch("BATCH-001");

        vm.prank(transporter2);
        vm.expectRevert("BatchCustody: batch reserved by another transporter");
        custody.claimBatch("BATCH-001", h);
    }

    function test_ClaimBatch_RevertsIfReserverLostTransporterRole() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        vm.prank(transporter1);
        custody.reserveBatch("BATCH-001");

        vm.startPrank(admin);
        registry.revokeParticipant(transporter1, registry.TRANSPORTER_ROLE());
        vm.stopPrank();

        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: caller is not a transporter");
        custody.claimBatch("BATCH-001", h);
    }

    function test_ClaimBatch_RevertsIfAlreadyClaimed() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);

        _claim("BATCH-001", transporter1, h);

        vm.prank(transporter2);
        vm.expectRevert("BatchCustody: batch not reserved for pickup");
        custody.claimBatch("BATCH-001", h);
    }

    function test_ReserveBatch_Success() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);

        vm.expectEmit(true, true, false, true);
        emit BatchCustody.BatchReserved("BATCH-001", transporter1, block.timestamp + 48 hours);

        vm.prank(transporter1);
        custody.reserveBatch("BATCH-001");

        (BatchCustody.Status status, BatchCustody.Stage stage, address custodianAddr,) = custody.batches("BATCH-001");
        assertEq(uint8(status), uint8(BatchCustody.Status.Reserved));
        assertEq(uint8(stage), uint8(BatchCustody.Stage.Farm));
        assertEq(custodianAddr, farmer);
        assertEq(custody.reservedBy("BATCH-001"), transporter1);
        assertEq(custody.destinations("BATCH-001"), mill);
        assertEq(custody.reservedUntil("BATCH-001"), block.timestamp + 48 hours);
        assertEq(custody.RESERVATION_TTL(), 48 hours);
    }

    function test_ReserveBatch_RevertsIfNotTransporter() public {
        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, keccak256("data"));

        vm.prank(mill);
        vm.expectRevert("BatchCustody: caller is not a transporter");
        custody.reserveBatch("BATCH-001");
    }

    function test_ReserveBatch_RevertsIfNotListed() public {
        bytes32 h = keccak256("data");
        _walkToMill("BATCH-001", h);

        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: batch not listed for pickup");
        custody.reserveBatch("BATCH-001");
    }

    function test_ReserveBatch_RevertsIfNotFound() public {
        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: batch not listed for pickup");
        custody.reserveBatch("BATCH-DOES-NOT-EXIST");
    }

    function test_ReserveBatch_SecondReserveReverts() public {
        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, keccak256("data"));
        vm.prank(transporter1);
        custody.reserveBatch("BATCH-001");

        vm.prank(transporter2);
        vm.expectRevert("BatchCustody: batch not listed for pickup");
        custody.reserveBatch("BATCH-001");

        assertEq(custody.reservedBy("BATCH-001"), transporter1);
    }

    function test_ReleaseBatch_ByReserver() public {
        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, keccak256("data"));
        vm.prank(transporter1);
        custody.reserveBatch("BATCH-001");

        vm.expectEmit(true, true, true, true);
        emit BatchCustody.ReservationReleased("BATCH-001", transporter1, transporter1);

        vm.prank(transporter1);
        custody.releaseBatch("BATCH-001");

        (BatchCustody.Status status,, address custodianAddr,) = custody.batches("BATCH-001");
        assertEq(uint8(status), uint8(BatchCustody.Status.Listed));
        assertEq(custodianAddr, farmer);
        assertEq(custody.reservedBy("BATCH-001"), address(0));
    }

    function test_ReleaseBatch_ByListingCustodian() public {
        bytes32 h = keccak256("data");
        _walkToMill("BATCH-001", h);
        vm.prank(mill);
        custody.postForPickup("BATCH-001", storageFacility, h);
        vm.prank(transporter1);
        custody.reserveBatch("BATCH-001");

        vm.expectEmit(true, true, true, true);
        emit BatchCustody.ReservationReleased("BATCH-001", transporter1, mill);

        vm.prank(mill);
        custody.releaseBatch("BATCH-001");

        (BatchCustody.Status status,,,) = custody.batches("BATCH-001");
        assertEq(uint8(status), uint8(BatchCustody.Status.Listed));
        assertEq(custody.reservedBy("BATCH-001"), address(0));
        assertEq(custody.destinations("BATCH-001"), storageFacility);
    }

    function test_ReleaseBatch_RevertsIfCallerIsNeitherReserverNorCustodian() public {
        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, keccak256("data"));
        vm.prank(transporter1);
        custody.reserveBatch("BATCH-001");

        vm.prank(transporter2);
        vm.expectRevert("BatchCustody: caller cannot release this reservation");
        custody.releaseBatch("BATCH-001");

        vm.prank(mill);
        vm.expectRevert("BatchCustody: caller cannot release this reservation");
        custody.releaseBatch("BATCH-001");
    }

    function test_ReleaseBatch_RevertsIfNotReserved() public {
        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, keccak256("data"));

        vm.prank(farmer);
        vm.expectRevert("BatchCustody: batch not reserved");
        custody.releaseBatch("BATCH-001");
    }

    function test_ReleaseBatch_RevertsAfterClaim() public {
        bytes32 h = keccak256("data");
        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        _claim("BATCH-001", transporter1, h);

        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: batch not reserved");
        custody.releaseBatch("BATCH-001");
    }

    function test_ReleasedBatch_CanBeReservedAndClaimedByAnother() public {
        bytes32 h = keccak256("data");
        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        vm.prank(transporter1);
        custody.reserveBatch("BATCH-001");
        vm.prank(transporter1);
        custody.releaseBatch("BATCH-001");

        _claim("BATCH-001", transporter2, h);

        (BatchCustody.Status status,, address custodianAddr,) = custody.batches("BATCH-001");
        assertEq(uint8(status), uint8(BatchCustody.Status.Claimed));
        assertEq(custodianAddr, transporter2);
    }

    function test_Reserved_BlocksListingAndHandover() public {
        bytes32 h = keccak256("data");
        _walkToMill("BATCH-001", h);
        vm.prank(mill);
        custody.postForPickup("BATCH-001", storageFacility, h);
        vm.prank(transporter1);
        custody.reserveBatch("BATCH-001");

        vm.prank(mill);
        vm.expectRevert("BatchCustody: batch not in a listable state");
        custody.postForPickup("BATCH-001", storageFacility, h);

        vm.prank(storageFacility);
        vm.expectRevert("BatchCustody: batch not pending handover");
        custody.confirmReceipt("BATCH-001", h);
    }

    function _reserve(string memory batchId, address transporter) internal returns (uint256) {
        vm.prank(farmer);
        custody.createBatch(batchId, mill, keccak256("data"));
        vm.prank(transporter);
        custody.reserveBatch(batchId);
        return custody.reservedUntil(batchId);
    }

    function test_ClaimBatch_WorksUntilTheDeadline() public {
        uint256 deadline = _reserve("BATCH-001", transporter1);

        vm.warp(deadline - 1);
        vm.prank(transporter1);
        custody.claimBatch("BATCH-001", keccak256("data"));

        (BatchCustody.Status status,, address custodianAddr,) = custody.batches("BATCH-001");
        assertEq(uint8(status), uint8(BatchCustody.Status.Claimed));
        assertEq(custodianAddr, transporter1);
        assertEq(custody.reservedUntil("BATCH-001"), 0);
    }

    function test_ClaimBatch_RevertsAfterTheDeadline() public {
        uint256 deadline = _reserve("BATCH-001", transporter1);

        vm.warp(deadline);
        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: reservation expired");
        custody.claimBatch("BATCH-001", keccak256("data"));
    }

    function test_ReleaseBatch_AnyoneAfterTheDeadline() public {
        uint256 deadline = _reserve("BATCH-001", transporter1);

        vm.warp(deadline - 1);
        vm.prank(transporter2);
        vm.expectRevert("BatchCustody: caller cannot release this reservation");
        custody.releaseBatch("BATCH-001");

        vm.warp(deadline);
        vm.expectEmit(true, true, true, true);
        emit BatchCustody.ReservationReleased("BATCH-001", transporter1, transporter2);
        vm.prank(transporter2);
        custody.releaseBatch("BATCH-001");

        (BatchCustody.Status status,,,) = custody.batches("BATCH-001");
        assertEq(uint8(status), uint8(BatchCustody.Status.Listed));
        assertEq(custody.reservedBy("BATCH-001"), address(0));
        assertEq(custody.reservedUntil("BATCH-001"), 0);
    }

    function test_ReleaseBatch_ClearsTheDeadline() public {
        _reserve("BATCH-001", transporter1);

        vm.prank(transporter1);
        custody.releaseBatch("BATCH-001");

        assertEq(custody.reservedUntil("BATCH-001"), 0);
    }

    function test_ReserveBatch_TakesOverAnExpiredReservation() public {
        uint256 deadline = _reserve("BATCH-001", transporter1);

        vm.warp(deadline - 1);
        vm.prank(transporter2);
        vm.expectRevert("BatchCustody: batch not listed for pickup");
        custody.reserveBatch("BATCH-001");

        vm.warp(deadline);
        vm.expectEmit(true, true, true, true);
        emit BatchCustody.ReservationReleased("BATCH-001", transporter1, transporter2);
        vm.expectEmit(true, true, false, true);
        emit BatchCustody.BatchReserved("BATCH-001", transporter2, deadline + 48 hours);
        vm.prank(transporter2);
        custody.reserveBatch("BATCH-001");

        assertEq(custody.reservedBy("BATCH-001"), transporter2);
        assertEq(custody.reservedUntil("BATCH-001"), deadline + 48 hours);

        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: batch reserved by another transporter");
        custody.claimBatch("BATCH-001", keccak256("data"));

        vm.prank(transporter2);
        custody.claimBatch("BATCH-001", keccak256("data"));
    }

    function _expectReserveBlocked(string memory batchId, address transporter) internal {
        assertTrue(custody.isReservationBlocked(batchId, transporter));
        vm.prank(transporter);
        vm.expectRevert("BatchCustody: transporter already gave up this batch");
        custody.reserveBatch(batchId);
    }

    function test_ReserveBatch_RevertsAfterOwnRelease() public {
        _reserve("BATCH-001", transporter1);
        assertFalse(custody.isReservationBlocked("BATCH-001", transporter1));

        vm.prank(transporter1);
        custody.releaseBatch("BATCH-001");

        _expectReserveBlocked("BATCH-001", transporter1);
        assertFalse(custody.isReservationBlocked("BATCH-001", transporter2));
    }

    function test_ReserveBatch_RevertsAfterReleaseByCustodian() public {
        _reserve("BATCH-001", transporter1);
        vm.prank(farmer);
        custody.releaseBatch("BATCH-001");

        _expectReserveBlocked("BATCH-001", transporter1);
        assertFalse(custody.isReservationBlocked("BATCH-001", farmer));
    }

    function test_ReserveBatch_RevertsForOwnExpiredReservation() public {
        uint256 deadline = _reserve("BATCH-001", transporter1);

        vm.warp(deadline - 1);
        assertFalse(custody.isReservationBlocked("BATCH-001", transporter1));

        vm.warp(deadline);
        _expectReserveBlocked("BATCH-001", transporter1);
        assertFalse(custody.isReservationBlocked("BATCH-001", transporter2));
    }

    function test_ReserveBatch_RevertsAfterExpiryReleasedByAnyone() public {
        uint256 deadline = _reserve("BATCH-001", transporter1);
        vm.warp(deadline);
        vm.prank(mill);
        custody.releaseBatch("BATCH-001");

        _expectReserveBlocked("BATCH-001", transporter1);
        assertFalse(custody.isReservationBlocked("BATCH-001", mill));
    }

    function test_ReserveBatch_RevertsAfterExpiredReservationTakenOver() public {
        uint256 deadline = _reserve("BATCH-001", transporter1);
        vm.warp(deadline);
        vm.prank(transporter2);
        custody.reserveBatch("BATCH-001");
        vm.prank(transporter2);
        custody.releaseBatch("BATCH-001");

        _expectReserveBlocked("BATCH-001", transporter1);
        _expectReserveBlocked("BATCH-001", transporter2);
    }

    function test_ReserveBatch_BlockedTransporterStaysBlockedAtLaterStage() public {
        bytes32 h = keccak256("data");
        _reserve("BATCH-001", transporter1);
        vm.prank(transporter1);
        custody.releaseBatch("BATCH-001");

        _claim("BATCH-001", transporter2, h);
        vm.prank(transporter2);
        custody.initiateHandover("BATCH-001", mill, h);
        vm.prank(mill);
        custody.confirmReceipt("BATCH-001", h);
        vm.prank(mill);
        custody.postForPickup("BATCH-001", storageFacility, h);

        _expectReserveBlocked("BATCH-001", transporter1);

        assertFalse(custody.isReservationBlocked("BATCH-001", transporter2));
        vm.prank(transporter2);
        custody.reserveBatch("BATCH-001");
        assertEq(custody.reservedBy("BATCH-001"), transporter2);
    }

    function test_ReserveBatch_BlockedTransporterCanReserveOtherBatches() public {
        _reserve("BATCH-001", transporter1);
        vm.prank(transporter1);
        custody.releaseBatch("BATCH-001");

        _reserve("BATCH-002", transporter1);

        assertEq(custody.reservedBy("BATCH-002"), transporter1);
    }

    function test_ExpiredReservation_StillBlocksListingAndHandover() public {
        uint256 deadline = _reserve("BATCH-001", transporter1);
        vm.warp(deadline);

        vm.prank(farmer);
        vm.expectRevert("BatchCustody: batch not in a listable state");
        custody.postForPickup("BATCH-001", mill, keccak256("data"));

        vm.prank(mill);
        vm.expectRevert("BatchCustody: batch not pending handover");
        custody.confirmReceipt("BATCH-001", keccak256("data"));
    }

    function _claim(string memory batchId, address transporter, bytes32 h) internal {
        vm.prank(transporter);
        custody.reserveBatch(batchId);
        vm.prank(transporter);
        custody.claimBatch(batchId, h);
    }

    function test_InitiateHandover_Success() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        _claim("BATCH-001", transporter1, h);

        vm.prank(transporter1);
        custody.initiateHandover("BATCH-001", mill, h);

        (BatchCustody.Status status, BatchCustody.Stage stage, address custodianAddr, address pendingTarget) =
            custody.batches("BATCH-001");

        assertEq(uint8(status), uint8(BatchCustody.Status.PendingHandover));
        assertEq(uint8(stage), uint8(BatchCustody.Stage.Farm));
        assertEq(custodianAddr, transporter1);
        assertEq(pendingTarget, mill);
    }

    function test_InitiateHandover_RevertsIfNotTransporter() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        _claim("BATCH-001", transporter1, h);
        vm.prank(transporter1);
        custody.initiateHandover("BATCH-001", mill, h);
        vm.prank(mill);
        custody.confirmReceipt("BATCH-001", h);

        vm.prank(mill);
        vm.expectRevert("BatchCustody: caller is not a transporter");
        custody.initiateHandover("BATCH-001", storageFacility, h);
    }

    function test_InitiateHandover_RevertsIfNotCustodian() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        _claim("BATCH-001", transporter1, h);

        vm.prank(transporter2);
        vm.expectRevert("BatchCustody: caller is not current custodian");
        custody.initiateHandover("BATCH-001", mill, h);
    }

    function test_InitiateHandover_RevertsIfNotFound() public {
        bytes32 h = keccak256("data");

        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: batch not found");
        custody.initiateHandover("BATCH-DOES-NOT-EXIST", mill, h);
    }

    function test_InitiateHandover_RevertsIfNotHeld() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        _claim("BATCH-001", transporter1, h);

        vm.prank(transporter1);
        custody.initiateHandover("BATCH-001", mill, h);

        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: batch not in a handover-ready state");
        custody.initiateHandover("BATCH-001", storageFacility, h);
    }

    function test_InitiateHandover_RevertsIfinvalidTargetRole() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        _claim("BATCH-001", transporter1, h);

        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: target is not the next stage");
        custody.initiateHandover("BATCH-001", exporter, h);
    }

    function test_InitiateHandover_CannotTargetfarmer() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        _claim("BATCH-001", transporter1, h);

        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: target is not the next stage");
        custody.initiateHandover("BATCH-001", farmer, h);
    }

    function test_InitiateHandover_CannottargetTransporter() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        _claim("BATCH-001", transporter1, h);

        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: target is not the next stage");
        custody.initiateHandover("BATCH-001", transporter2, h);
    }

    function test_ConfirmReceipt_Success() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        _claim("BATCH-001", transporter1, h);
        vm.prank(transporter1);
        custody.initiateHandover("BATCH-001", mill, h);

        vm.prank(mill);
        custody.confirmReceipt("BATCH-001", h);

        (BatchCustody.Status status, BatchCustody.Stage stage, address custodianAddr, address pendingTarget) =
            custody.batches("BATCH-001");

        assertEq(uint8(status), uint8(BatchCustody.Status.Claimed));
        assertEq(uint8(stage), uint8(BatchCustody.Stage.Mill));
        assertEq(custodianAddr, mill);
        assertEq(pendingTarget, address(0));
    }

    function test_ConfirmReceipt_RevertsIfNotPending() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        _claim("BATCH-001", transporter1, h);

        vm.prank(mill);
        vm.expectRevert("BatchCustody: batch not pending handover");
        custody.confirmReceipt("BATCH-001", h);
    }

    function test_ConfirmReceipt_RevertsIfNotPendingTarget() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        _claim("BATCH-001", transporter1, h);
        vm.prank(transporter1);
        custody.initiateHandover("BATCH-001", mill, h);

        vm.prank(storageFacility);
        vm.expectRevert("BatchCustody: caller is not the pending target");
        custody.confirmReceipt("BATCH-001", h);
    }

    function test_ConfirmReceipt_AdvancesStageCorrectly() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        _claim("BATCH-001", transporter1, h);
        vm.prank(transporter1);
        custody.initiateHandover("BATCH-001", mill, h);
        vm.prank(mill);
        custody.confirmReceipt("BATCH-001", h);

        (, BatchCustody.Stage stageAfterMill, address custodianAfterMill,) = custody.batches("BATCH-001");
        assertEq(uint8(stageAfterMill), uint8(BatchCustody.Stage.Mill));
        assertEq(custodianAfterMill, mill);

        vm.prank(mill);
        custody.postForPickup("BATCH-001", storageFacility, h);
        _claim("BATCH-001", transporter1, h);
        vm.prank(transporter1);
        custody.initiateHandover("BATCH-001", storageFacility, h);
        vm.prank(storageFacility);
        custody.confirmReceipt("BATCH-001", h);

        (, BatchCustody.Stage stageAfterStorage, address custodianAfterStorage,) = custody.batches("BATCH-001");
        assertEq(uint8(stageAfterStorage), uint8(BatchCustody.Stage.Storage));
        assertEq(custodianAfterStorage, storageFacility);

        vm.prank(storageFacility);
        custody.postForPickup("BATCH-001", exporter, h);
        _claim("BATCH-001", transporter1, h);
        vm.prank(transporter1);
        custody.initiateHandover("BATCH-001", exporter, h);
        vm.prank(exporter);
        custody.confirmReceipt("BATCH-001", h);

        (, BatchCustody.Stage stageAfterExporter, address custodianAfterExporter,) = custody.batches("BATCH-001");
        assertEq(uint8(stageAfterExporter), uint8(BatchCustody.Stage.Exporter));
        assertEq(custodianAfterExporter, exporter);
    }

    function test_PostForPickup_RevertsIfTransporterRelists() public {
        bytes32 h = keccak256("data");
        address otherStorage = address(0x52);
        vm.startPrank(admin);
        registry.registerParticipant(otherStorage, registry.STORAGE_ROLE());
        vm.stopPrank();

        _walkToMill("BATCH-001", h);
        vm.prank(mill);
        custody.postForPickup("BATCH-001", storageFacility, h);
        _claim("BATCH-001", transporter1, h);

        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: caller does not hold the current stage role");
        custody.postForPickup("BATCH-001", otherStorage, h);

        assertEq(custody.destinations("BATCH-001"), storageFacility);
    }

    function test_PostForPickup_RevertsIfCarrierAlsoHoldsStageRole() public {
        bytes32 h = keccak256("data");
        address otherStorage = address(0x52);
        vm.startPrank(admin);
        registry.registerParticipant(otherStorage, registry.STORAGE_ROLE());
        registry.registerParticipant(transporter1, registry.MILL_ROLE());
        vm.stopPrank();

        _walkToMill("BATCH-001", h);
        vm.prank(mill);
        custody.postForPickup("BATCH-001", storageFacility, h);
        _claim("BATCH-001", transporter1, h);

        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: batch is in transit");
        custody.postForPickup("BATCH-001", otherStorage, h);

        (BatchCustody.Status status,, address custodian,) = custody.batches("BATCH-001");
        assertEq(uint8(status), uint8(BatchCustody.Status.Claimed));
        assertEq(custodian, transporter1);
        assertEq(custody.destinations("BATCH-001"), storageFacility);
    }

    function test_PostForPickup_AllowsTwoRoleWalletAfterReceipt() public {
        bytes32 h = keccak256("data");
        vm.startPrank(admin);
        registry.registerParticipant(mill, registry.TRANSPORTER_ROLE());
        vm.stopPrank();

        _walkToMill("BATCH-001", h);

        vm.prank(mill);
        custody.postForPickup("BATCH-001", storageFacility, h);

        (BatchCustody.Status status,,,) = custody.batches("BATCH-001");
        assertEq(uint8(status), uint8(BatchCustody.Status.Listed));
        assertEq(custody.destinations("BATCH-001"), storageFacility);
    }

    function test_PostForPickup_RevertsIfCustodianLostStageRole() public {
        bytes32 h = keccak256("data");
        _walkToMill("BATCH-001", h);

        vm.startPrank(admin);
        registry.revokeParticipant(mill, registry.MILL_ROLE());
        vm.stopPrank();

        vm.prank(mill);
        vm.expectRevert("BatchCustody: caller does not hold the current stage role");
        custody.postForPickup("BATCH-001", storageFacility, h);
    }

    function test_InitiateHandover_RevertsIfTargetIsNotDestination() public {
        bytes32 h = keccak256("data");
        address otherStorage = address(0x52);
        vm.startPrank(admin);
        registry.registerParticipant(otherStorage, registry.STORAGE_ROLE());
        vm.stopPrank();

        _walkToMill("BATCH-001", h);
        vm.prank(mill);
        custody.postForPickup("BATCH-001", storageFacility, h);
        _claim("BATCH-001", transporter1, h);

        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: target does not match active destination");
        custody.initiateHandover("BATCH-001", otherStorage, h);
    }

    function test_Destination_SetOnListingAndClearedOnReceipt() public {
        bytes32 h = keccak256("data");

        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        assertEq(custody.destinations("BATCH-001"), mill);

        _claim("BATCH-001", transporter1, h);
        vm.prank(transporter1);
        custody.initiateHandover("BATCH-001", mill, h);
        vm.prank(mill);
        custody.confirmReceipt("BATCH-001", h);
        assertEq(custody.destinations("BATCH-001"), address(0));

        vm.prank(mill);
        custody.postForPickup("BATCH-001", storageFacility, h);
        assertEq(custody.destinations("BATCH-001"), storageFacility);
    }

    function test_CreateBatch_RevertsIfDataHashIsEmpty() public {
        vm.prank(farmer);
        vm.expectRevert("BatchCustody: data hash is empty");
        custody.createBatch("BATCH-001", mill, bytes32(0));
    }

    function test_PostForPickup_RevertsIfDataHashIsEmpty() public {
        _walkToMill("BATCH-001", keccak256("data"));

        vm.prank(mill);
        vm.expectRevert("BatchCustody: data hash is empty");
        custody.postForPickup("BATCH-001", storageFacility, bytes32(0));
    }

    function test_ClaimBatch_RevertsIfDataHashIsEmpty() public {
        _reserve("BATCH-001", transporter1);

        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: data hash is empty");
        custody.claimBatch("BATCH-001", bytes32(0));
    }

    function test_InitiateHandover_RevertsIfDataHashIsEmpty() public {
        bytes32 h = keccak256("data");
        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        _claim("BATCH-001", transporter1, h);

        vm.prank(transporter1);
        vm.expectRevert("BatchCustody: data hash is empty");
        custody.initiateHandover("BATCH-001", mill, bytes32(0));
    }

    function test_ConfirmReceipt_RevertsIfDataHashIsEmpty() public {
        bytes32 h = keccak256("data");
        vm.prank(farmer);
        custody.createBatch("BATCH-001", mill, h);
        _claim("BATCH-001", transporter1, h);
        vm.prank(transporter1);
        custody.initiateHandover("BATCH-001", mill, h);

        vm.prank(mill);
        vm.expectRevert("BatchCustody: data hash is empty");
        custody.confirmReceipt("BATCH-001", bytes32(0));
    }

    function test_FullRun_FarmToRetailer() public {
        _walkToRetailer("BATCH-001", keccak256("data"));

        (BatchCustody.Status status, BatchCustody.Stage stage, address custodianAddr, address pendingTarget) =
            custody.batches("BATCH-001");

        assertEq(uint8(status), uint8(BatchCustody.Status.Claimed));
        assertEq(uint8(stage), uint8(BatchCustody.Stage.Retailer));
        assertEq(custodianAddr, retailer);
        assertEq(pendingTarget, address(0));
        assertEq(custody.destinations("BATCH-001"), address(0));
    }

    function test_SetRegistry_OwnerCanSwapRegistry() public {
        vm.prank(admin);
        ParticipantRegistry newRegistry = new ParticipantRegistry(admin);

        vm.expectEmit(true, true, false, false);
        emit BatchCustody.RegistryChanged(address(registry), address(newRegistry));

        vm.prank(admin);
        custody.setRegistry(address(newRegistry));

        assertEq(address(custody.participantRegistry()), address(newRegistry));
    }

    function test_SetRegistry_RevertsIfNotOwner() public {
        address secondAdmin = address(0xA2);
        bytes32 adminRole = registry.DEFAULT_ADMIN_ROLE();
        vm.prank(admin);
        registry.grantRole(adminRole, secondAdmin);
        ParticipantRegistry newRegistry = new ParticipantRegistry(secondAdmin);

        vm.prank(mill);
        vm.expectRevert("BatchCustody: caller is not the registry owner");
        custody.setRegistry(address(newRegistry));

        vm.prank(secondAdmin);
        vm.expectRevert("BatchCustody: caller is not the registry owner");
        custody.setRegistry(address(newRegistry));
    }

    function test_SetRegistry_RevertsIfNewRegistryHasAnotherOwner() public {
        ParticipantRegistry newRegistry = new ParticipantRegistry(mill);

        vm.prank(admin);
        vm.expectRevert("BatchCustody: new registry has a different owner");
        custody.setRegistry(address(newRegistry));
    }

    function test_SetRegistry_RevertsIfNotAContract() public {
        vm.prank(admin);
        vm.expectRevert();
        custody.setRegistry(address(0xBEEF));
    }

    function test_SetRegistry_FollowsAnOwnershipTransfer() public {
        address newOwner = address(0xA2);
        vm.prank(admin);
        registry.transferOwnership(newOwner);
        vm.prank(newOwner);
        registry.acceptOwnership();

        ParticipantRegistry oldOwnerRegistry = new ParticipantRegistry(admin);
        vm.prank(admin);
        vm.expectRevert("BatchCustody: caller is not the registry owner");
        custody.setRegistry(address(oldOwnerRegistry));

        ParticipantRegistry newRegistry = new ParticipantRegistry(newOwner);
        vm.prank(newOwner);
        custody.setRegistry(address(newRegistry));
        assertEq(address(custody.participantRegistry()), address(newRegistry));
    }

    function test_SetRegistry_RevertsIfZeroAddress() public {
        vm.prank(admin);
        vm.expectRevert("BatchCustody: registry is the zero address");
        custody.setRegistry(address(0));
    }

    function test_SupportsInterface_AnswersErc165Probes() public view {
        assertTrue(custody.supportsInterface(0x01ffc9a7));
        assertFalse(custody.supportsInterface(0xd9b67a26));
        assertFalse(custody.supportsInterface(0x80ac58cd));
        assertFalse(custody.supportsInterface(0xffffffff));
    }
}
