//SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../src/ParticipantRegistry.sol";

contract ParticipantRegistryTest is Test {
    ParticipantRegistry registry;

    address admin = makeAddr("admin");
    address farmer = makeAddr("farmer");

    function setUp() public {
        registry = new ParticipantRegistry(admin);
    }

    function test_AdminCanRegisterFarmer() public {
        bytes32 farmerRole = registry.FARMER_ROLE();

        vm.prank(admin);
        registry.registerParticipant(farmer, farmerRole);

        assertTrue(registry.hasRole(farmerRole, farmer));
    }

    function test_NonAdminCannotRegisterFarmer() public {
        bytes32 farmerRole = registry.FARMER_ROLE();

        vm.prank(farmer);
        vm.expectRevert();
        registry.registerParticipant(farmer, farmerRole);
    }

    function test_AdminCanRevokeFarmer() public {
        bytes32 farmerRole = registry.FARMER_ROLE();

        vm.prank(admin);
        registry.registerParticipant(farmer, farmerRole);

        vm.prank(admin);
        registry.revokeParticipant(farmer, farmerRole);

        assertFalse(registry.hasRole(farmerRole, farmer));
    }

    function test_NonAdminCannotRevokeFarmer() public {
        bytes32 farmerRole = registry.FARMER_ROLE();

        vm.prank(admin);
        registry.registerParticipant(farmer, farmerRole);

        vm.prank(farmer);
        vm.expectRevert();
        registry.revokeParticipant(farmer, farmerRole);

        assertTrue(registry.hasRole(farmerRole, farmer));
    }

    function test_CannotRegisterAsAdminRole() public {
        bytes32 adminRole = registry.DEFAULT_ADMIN_ROLE();

        vm.prank(admin);
        vm.expectRevert("ParticipantRegistry: cannot assign admin role via registration");
        registry.registerParticipant(farmer, adminRole);
    }

    function test_CannotRevokeAdminRole() public {
        bytes32 adminRole = registry.DEFAULT_ADMIN_ROLE();

        vm.prank(admin);
        vm.expectRevert("ParticipantRegistry: cannot revoke admin role via this function");
        registry.revokeParticipant(admin, adminRole);
    }

    function test_MultipleParticipantsCanHoldSameRole() public {
        address transporterA = makeAddr("transporterA");
        address transporterB = makeAddr("transporterB");
        bytes32 transporterRole = registry.TRANSPORTER_ROLE();

        vm.prank(admin);
        registry.registerParticipant(transporterA, transporterRole);

        vm.prank(admin);
        registry.registerParticipant(transporterB, transporterRole);

        assertTrue(registry.hasRole(transporterRole, transporterA));
        assertTrue(registry.hasRole(transporterRole, transporterB));
    }

    function test_ConstructorGrantsAdminToMinistryNotDeployer() public view {
        bytes32 adminRole = registry.DEFAULT_ADMIN_ROLE();

        assertTrue(registry.hasRole(adminRole, admin));
        assertFalse(registry.hasRole(adminRole, address(this)));
    }

    bytes32 constant ADMIN_ROLE = 0x00;
    address secondAdmin = makeAddr("secondAdmin");
    address outsider = makeAddr("outsider");

    function _addAdmin(address account) internal {
        vm.prank(admin);
        registry.grantRole(ADMIN_ROLE, account);
    }

    function _expectNotOwner(address caller) internal {
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, caller));
        vm.prank(caller);
    }

    function _transferTo(address newOwner) internal {
        vm.prank(admin);
        registry.transferOwnership(newOwner);
        vm.prank(newOwner);
        registry.acceptOwnership();
    }

    function test_ConstructorMakesTheFirstAdminTheOwner() public view {
        assertEq(registry.owner(), admin);
        address[] memory admins = registry.getRoleMembers(ADMIN_ROLE);
        assertEq(admins.length, 1);
        assertEq(admins[0], admin);
    }

    function test_OwnerAddsAnAdminWhoCanRegisterAndRevoke() public {
        bytes32 farmerRole = registry.FARMER_ROLE();
        _addAdmin(secondAdmin);

        address[] memory admins = registry.getRoleMembers(ADMIN_ROLE);
        assertEq(admins.length, 2);
        assertEq(admins[1], secondAdmin);

        vm.prank(secondAdmin);
        registry.registerParticipant(farmer, farmerRole);
        assertTrue(registry.hasRole(farmerRole, farmer));
        vm.prank(secondAdmin);
        registry.revokeParticipant(farmer, farmerRole);
        assertFalse(registry.hasRole(farmerRole, farmer));
    }

    function test_OwnerRemovesAnAdmin() public {
        bytes32 farmerRole = registry.FARMER_ROLE();
        _addAdmin(secondAdmin);

        vm.prank(admin);
        registry.revokeRole(ADMIN_ROLE, secondAdmin);

        assertFalse(registry.hasRole(ADMIN_ROLE, secondAdmin));
        assertEq(registry.getRoleMemberCount(ADMIN_ROLE), 1);
        vm.prank(secondAdmin);
        vm.expectRevert();
        registry.registerParticipant(farmer, farmerRole);
    }

    function test_AdminCannotAddAnAdmin() public {
        _addAdmin(secondAdmin);

        _expectNotOwner(secondAdmin);
        registry.grantRole(ADMIN_ROLE, outsider);

        assertFalse(registry.hasRole(ADMIN_ROLE, outsider));
    }

    function test_AdminCannotRemoveAnotherAdminOrTheOwner() public {
        _addAdmin(secondAdmin);
        _addAdmin(outsider);

        _expectNotOwner(secondAdmin);
        registry.revokeRole(ADMIN_ROLE, outsider);
        _expectNotOwner(secondAdmin);
        registry.revokeRole(ADMIN_ROLE, admin);

        assertEq(registry.getRoleMemberCount(ADMIN_ROLE), 3);
    }

    function test_OutsiderCannotChangeAdmins() public {
        _expectNotOwner(outsider);
        registry.grantRole(ADMIN_ROLE, outsider);
        _expectNotOwner(outsider);
        registry.revokeRole(ADMIN_ROLE, admin);
    }

    function test_AdminCanStepDown() public {
        _addAdmin(secondAdmin);

        vm.prank(secondAdmin);
        registry.renounceRole(ADMIN_ROLE, secondAdmin);

        assertFalse(registry.hasRole(ADMIN_ROLE, secondAdmin));
    }

    function test_OwnerCannotBeRemovedAsAdmin() public {
        vm.prank(admin);
        vm.expectRevert("ParticipantRegistry: the owner cannot be removed as admin");
        registry.revokeRole(ADMIN_ROLE, admin);

        vm.prank(admin);
        vm.expectRevert("ParticipantRegistry: the owner cannot be removed as admin");
        registry.renounceRole(ADMIN_ROLE, admin);

        assertTrue(registry.hasRole(ADMIN_ROLE, admin));
    }

    function test_OwnershipCannotBeGivenUpWithoutASuccessor() public {
        vm.prank(admin);
        vm.expectRevert("ParticipantRegistry: ownership can only be transferred");
        registry.renounceOwnership();

        assertEq(registry.owner(), admin);
    }

    function test_OwnershipMovesOnlyWhenTheNewOwnerAccepts() public {
        vm.prank(admin);
        registry.transferOwnership(secondAdmin);

        assertEq(registry.owner(), admin);
        assertEq(registry.pendingOwner(), secondAdmin);
        assertFalse(registry.hasRole(ADMIN_ROLE, secondAdmin));

        _expectNotOwner(outsider);
        registry.acceptOwnership();

        vm.prank(secondAdmin);
        registry.acceptOwnership();
        assertEq(registry.owner(), secondAdmin);
        assertEq(registry.pendingOwner(), address(0));
        assertTrue(registry.hasRole(ADMIN_ROLE, secondAdmin));
    }

    function test_PreviousOwnerStaysAdminUntilTheNewOwnerRemovesThem() public {
        _transferTo(secondAdmin);

        assertTrue(registry.hasRole(ADMIN_ROLE, admin));
        _expectNotOwner(admin);
        registry.grantRole(ADMIN_ROLE, outsider);

        vm.prank(secondAdmin);
        registry.revokeRole(ADMIN_ROLE, admin);
        assertFalse(registry.hasRole(ADMIN_ROLE, admin));
    }

    function test_AnAdminWhoBecomesOwnerIsListedOnce() public {
        _addAdmin(secondAdmin);
        _transferTo(secondAdmin);

        assertEq(registry.getRoleMemberCount(ADMIN_ROLE), 2);
    }

    function test_OwnerCanCancelATransfer() public {
        vm.startPrank(admin);
        registry.transferOwnership(secondAdmin);
        registry.transferOwnership(address(0));
        vm.stopPrank();

        _expectNotOwner(secondAdmin);
        registry.acceptOwnership();
        assertEq(registry.owner(), admin);
    }

    function test_OnlyTheOwnerCanStartATransfer() public {
        _addAdmin(secondAdmin);

        _expectNotOwner(secondAdmin);
        registry.transferOwnership(secondAdmin);
    }
}
