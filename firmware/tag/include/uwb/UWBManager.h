// #pragma once
// #include "common/include/uwb/UWBManager.h"
// #include <vector>
// #include "AnchorTable.h"
// // #include "UWBMeasurement.h"

// enum class UwbRangingState : byte
// {
//     Idle,
//     Ranging,
//     Completed,
//     Error
// };

// enum class UwbScanAnchorsState : byte
// {
//     Idle,
//     Scanning,
//     Completed,
//     Error
// };

// namespace tag
// {

//     class UWBManager : public common::UWBManager
//     {
//     public:
//         static UWBManager &init(Logger &logger, const MacAddress &mac);

//         void startRangingAsync();
//         UwbMeasurement getRangingAsyncResults() const;
//         UwbRangingState getRangingState() const;

//         void startScanAnchorsAsync();
//         UwbScanAnchorsState getScanAnchorsState() const;

//         void tick() override;

//     private:
//         AnchorTable anchorTable;    
//         UwbRangingState rangingState;
//         UwbScanAnchorsState scanAnchorsState;
        
//         std::vector<UwbMeasurement> rangingResults;
//         uint8_t currentAnchorIndex;

//         UWBManager(Logger &logger, const MacAddress &mac);

//         void transmitDiscoveryReq();
//         void reset() override;
//     };
// }