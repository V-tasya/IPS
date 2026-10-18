// #include "uwb/UWBManager.h"

// namespace tag
// {
//     UWBManager &UWBManager::init(Logger &logger, const MacAddress &mac)
//     {
//         static UWBManager instance(logger, mac);
//         return instance;
//     }

//     UWBManager::UWBManager(Logger &logger, const MacAddress &mac) : common::UWBManager(logger, mac),
//                                                                             anchorTable(),
//                                                                             scanAnchorsState(UwbScanAnchorsState::Idle),
//                                                                             rangingState(UwbRangingState::Idle),
//                                                                             currentAnchorIndex(-1),
//                                                                             rangingResults()
//     {
//     }

//     void UWBManager::startRangingAsync()
//     {
//         if (rangingState == UwbRangingState::Ranging)
//         {
//             return;
//         }

//         if (anchorTable.empty())
//         {
//             rangingState = UwbRangingState::Error;
//             return;
//         }

//         rangingState = UwbRangingState::Ranging;
//         currentAnchorIndex = 0;
//         rangingResults.clear();
//         byte macAddress[2];
//         anchorTable.getShortAddressBytes(currentAnchorIndex, macAddress);
//         DW1000NgRTLS::transmitPoll(macAddress);
//         UwbState::TransmittingPoll;
//     }

//     void UWBManager::transmitDiscoveryReq()
//     {
//         byte Req[] = {DATA, SHORT_SRC_AND_DEST, DW1000NgRTLS::increaseSequenceNumber(), 0, 0, 0, 0, 0, 0, DISCOVERY_TAG_REQ};
//         DW1000Ng::getNetworkId(&Req[3]);
//         mac.getShortBroadcast(&Req[5]);
//         DW1000Ng::getDeviceAddress(&Req[7]);
//         DW1000Ng::setTransmitData(Req, sizeof(Req));
//         DW1000Ng::startTransmit();
//     }

//     void UWBManager::reset()
//     {
//         common::UWBManager::reset();
//         DW1000Ng::forceTRxOff();
//     }

//     void UWBManager::tick()
//     {
//         common::UWBManager::tick();

//         if (uwbState != UwbState::Idle && uwbState != UwbState::Error && sentAck)
//         {
//             sentAck = false;
//             DW1000Ng::startReceive();
//             uwbState = UwbState::WaitingPollAck;
//         }

//         if (uwbState != UwbState::Idle && uwbState != UwbState::Error && receivedAck)
//         {
//             receivedAck = false;
//             size_t respLen = DW1000Ng::getReceivedDataLength();
//             byte respData[respLen];
//             DW1000Ng::getReceivedData(respData, respLen);

//             if (respData[0] == DATA)
//             {
//                 uint16_t anhorShortAddress = (static_cast<uint16_t>(respData[7]) << 8) | respData[8];
//                 switch (respData[9])
//                 {
//                 case DISCOVERY_FINISHED:
//                     anchorTable.update(anhorShortAddress);
//                     uwbState = UwbState::Idle;
//                     return;
//                 case ACTIVITY_CONTROL:
//                     if (respData[10] == RANGING_CONTINUE)
//                     {
//                         DW1000NgRTLS::transmitFinalMessage(&respData[7], 1500, DW1000Ng::getTransmitTimestamp(), DW1000Ng::getReceiveTimestamp());
//                         uwbState = UwbState::TransmittingRange;
//                         return;
//                     }
//                     else if (respData[10] == ACTIVITY_FINISHED)
//                     {
//                         // anchorTable.update(anhorShortAddress);
//                         // uwbState = UwbState::Idle;
//                         return;
//                     }
//                 }
//             }
//         }
//     }
// }
