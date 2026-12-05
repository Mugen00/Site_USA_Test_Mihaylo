#pragma once

#include "CoreMinimal.h"
#include "CommonActivatableWidget.h"
#include "Combat/CombatStyleComponent.h"
#include "JadeCommonHUDWidget.generated.h"

class UProgressBar;
class UTextBlock;
class UBorder;
class USafeZone;

/**
 * CommonUI + UMG HUD Widget for Phantom Blade Zero / Donghua Wuxia combat interface:
 * - Auto-adapts Safe Zones across PC Ultrawide & PS5 TV margins
 * - CommonUI focus & L1/R1 style switching feedback
 * - Displays HP, Sha-Chi concentration, Style Rank (D-SSS), and active 5-style weapon
 */
UCLASS(Abstract, Blueprintable)
class JADESHATTER_API UJadeCommonHUDWidget : public UCommonActivatableWidget
{
    GENERATED_BODY()

public:
    virtual void NativeConstruct() override;

    UFUNCTION(BlueprintCallable, Category = "HUD|Combat")
    void UpdateVitals(float HealthNormalized, float QiNormalized, float ShaChiNormalized);

    UFUNCTION(BlueprintCallable, Category = "HUD|Combat")
    void UpdateStyleAndWeapon(EStyleRank Rank, float StyleMeter, ESpiritWeaponType ActiveWeapon);

    UFUNCTION(BlueprintImplementableEvent, Category = "HUD|Input")
    void OnInputMethodUpdated(bool bUsingGamepadDualSense);

protected:
    UPROPERTY(meta = (BindWidgetOptional))
    TObjectPtr<USafeZone> RootSafeZone = nullptr;

    UPROPERTY(meta = (BindWidgetOptional))
    TObjectPtr<UProgressBar> HealthBar = nullptr;

    UPROPERTY(meta = (BindWidgetOptional))
    TObjectPtr<UProgressBar> QiBar = nullptr;

    UPROPERTY(meta = (BindWidgetOptional))
    TObjectPtr<UProgressBar> ShaChiBar = nullptr;

    UPROPERTY(meta = (BindWidgetOptional))
    TObjectPtr<UTextBlock> StyleRankText = nullptr;

    UPROPERTY(meta = (BindWidgetOptional))
    TObjectPtr<UTextBlock> ActiveWeaponText = nullptr;

    UPROPERTY(meta = (BindWidgetOptional))
    TObjectPtr<UBorder> InkCalligraphyFrame = nullptr;
};
