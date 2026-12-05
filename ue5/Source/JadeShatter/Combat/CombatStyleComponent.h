#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "CombatStyleComponent.generated.h"

UENUM(BlueprintType)
enum class ESpiritWeaponType : uint8
{
    Unarmed      UMETA(DisplayName = "Unarmed Martial Arts (Рукопашный бой)"),
    Katana       UMETA(DisplayName = "Katana / Dao (Катана)"),
    Tonfa        UMETA(DisplayName = "Twin Tonfa (Тонфу)"),
    TwinSai      UMETA(DisplayName = "Twin Sai Daggers (Парные Сай)"),
    GuandaoSpear UMETA(DisplayName = "Guandao / Spear (Копьё / Гуаньдао)")
};

UENUM(BlueprintType)
enum class EStyleRank : uint8
{
    D   UMETA(DisplayName = "D - Awakening"),
    C   UMETA(DisplayName = "C - Cleave"),
    B   UMETA(DisplayName = "B - Gale"),
    A   UMETA(DisplayName = "A - Abyss"),
    S   UMETA(DisplayName = "S - Radiance"),
    SS  UMETA(DisplayName = "SS - Ascension"),
    SSS UMETA(DisplayName = "SSS - Heavenly Limit")
};

DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FOnStyleChanged, EStyleRank, NewRank, float, StyleMeter);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnWeaponSwitched, ESpiritWeaponType, NewWeapon);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnDomainAwakeningToggled, bool, bIsAwakened);

UCLASS(ClassGroup=(JadeShatter), meta=(BlueprintSpawnableComponent))
class JADESHATTER_API UCombatStyleComponent : public UActorComponent
{
    GENERATED_BODY()

public:
    UCombatStyleComponent();

    virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat|Weapons")
    ESpiritWeaponType ActiveWeapon = ESpiritWeaponType::Katana;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat|Style")
    float StylePoints = 0.0f;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat|Style")
    EStyleRank CurrentStyleRank = EStyleRank::D;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat|Awakening")
    float DomainGauge = 0.0f;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat|Awakening")
    bool bIsDomainAwakened = false;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Combat|Feel")
    float StyleDecayPerSecond = 8.5f;

    UPROPERTY(BlueprintAssignable)
    FOnStyleChanged OnStyleChanged;

    UPROPERTY(BlueprintAssignable)
    FOnWeaponSwitched OnWeaponSwitched;

    UPROPERTY(BlueprintAssignable)
    FOnDomainAwakeningToggled OnDomainAwakeningToggled;

    UFUNCTION(BlueprintCallable, Category = "Combat")
    void SwitchWeapon(ESpiritWeaponType NextWeapon);

    UFUNCTION(BlueprintCallable, Category = "Combat")
    void RegisterCombatAction(FName ActionId, float BaseStyleGain, bool bIsAerial = false, bool bIsParry = false);

    UFUNCTION(BlueprintCallable, Category = "Combat")
    void ApplyStylePenaltyOnHit();

    UFUNCTION(BlueprintCallable, Category = "Combat")
    void TriggerHitstop(float DurationSeconds);

    UFUNCTION(BlueprintCallable, Category = "Combat")
    void TriggerPerfectDodgeTimeDilation(float DurationSeconds = 1.4f, float Dilation = 0.28f);

    UFUNCTION(BlueprintCallable, Category = "Combat")
    bool TryToggleDomainAwakening();

    UFUNCTION(BlueprintPure, Category = "Combat")
    float GetStyleDamageMultiplier() const;

private:
    FName LastActionId = NAME_None;
    int32 ConsecutiveSameActionCount = 0;

    void RecalculateRank();
    void ResetTimeDilation();
};
