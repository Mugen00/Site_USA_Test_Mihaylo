#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "GameplayTagContainer.h"
#include "CultivationComponent.generated.h"

UENUM(BlueprintType)
enum class ECultivationRealm : uint8
{
    BodyTempering    UMETA(DisplayName = "Body Tempering (Закалка Тела)"),
    QiCondensation   UMETA(DisplayName = "Qi Condensation (Конденсация Ци)"),
    MeridianMaster   UMETA(DisplayName = "Meridian Master (Мастер Меридианов)"),
    GoldenCore       UMETA(DisplayName = "Golden Core (Золотое Ядро)"),
    SpiritEmperor    UMETA(DisplayName = "Spirit Emperor (Духовный Император)"),
    VoidSovereign    UMETA(DisplayName = "Void Sovereign (Повелитель Пустоты)"),
    HeavenlyLord     UMETA(DisplayName = "Heavenly Lord (Небесный Владыка)")
};

UENUM(BlueprintType)
enum class EHeavenlyElement : uint8
{
    CrimsonLotusFlame    UMETA(DisplayName = "Crimson Lotus Flame (Багровое Пламя)"),
    NineHeavensLightning UMETA(DisplayName = "Nine Heavens Lightning (Грозовая Молния)"),
    VoidJadeFrost        UMETA(DisplayName = "Void Jade Frost (Нефритовый Лёд)")
};

USTRUCT(BlueprintType)
struct FSpiritCoreData
{
    GENERATED_BODY()

    UPROPERTY(EditAnywhere, BlueprintReadWrite)
    FName CoreId = NAME_None;

    UPROPERTY(EditAnywhere, BlueprintReadWrite)
    FText CoreName;

    UPROPERTY(EditAnywhere, BlueprintReadWrite)
    int32 SpiritYears = 1000;

    UPROPERTY(EditAnywhere, BlueprintReadWrite)
    FGameplayTag GrantedAbilityTag;

    UPROPERTY(EditAnywhere, BlueprintReadWrite)
    float BonusAttackMultiplier = 0.08f;
};

DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FOnRealmBreakthrough, ECultivationRealm, NewRealm, int32, TribulationTier);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnSpiritCoreAbsorbed, const FSpiritCoreData&, AbsorbedCore);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnElementSwitched, EHeavenlyElement, NewElement);

UCLASS(ClassGroup=(JadeShatter), meta=(BlueprintSpawnableComponent))
class JADESHATTER_API UCultivationComponent : public UActorComponent
{
    GENERATED_BODY()

public:
    UCultivationComponent();

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Cultivation|Realm")
    ECultivationRealm CurrentRealm = ECultivationRealm::BodyTempering;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Cultivation|Realm")
    float CurrentQiXP = 0.0f;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Cultivation|Realm")
    float RequiredQiXP = 100.0f;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Cultivation|CombatQi")
    float CurrentSpiritEnergy = 100.0f;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Cultivation|CombatQi")
    float MaxSpiritEnergy = 100.0f;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Cultivation|Elements")
    EHeavenlyElement ActiveElement = EHeavenlyElement::CrimsonLotusFlame;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Cultivation|Cores")
    TArray<FSpiritCoreData> AbsorbedCores;

    UPROPERTY(BlueprintAssignable, Category = "Cultivation|Events")
    FOnRealmBreakthrough OnRealmBreakthrough;

    UPROPERTY(BlueprintAssignable, Category = "Cultivation|Events")
    FOnSpiritCoreAbsorbed OnSpiritCoreAbsorbed;

    UPROPERTY(BlueprintAssignable, Category = "Cultivation|Events")
    FOnElementSwitched OnElementSwitched;

    UFUNCTION(BlueprintCallable, Category = "Cultivation")
    void GainCultivationQi(float Amount);

    UFUNCTION(BlueprintCallable, Category = "Cultivation")
    bool CanAttemptBreakthrough() const;

    UFUNCTION(BlueprintCallable, Category = "Cultivation")
    bool ExecuteBreakthrough();

    UFUNCTION(BlueprintCallable, Category = "Cultivation")
    void AbsorbBossSpiritCore(const FSpiritCoreData& NewCore);

    UFUNCTION(BlueprintCallable, Category = "Cultivation")
    void SwitchHeavenlyElement(EHeavenlyElement NextElement);

    UFUNCTION(BlueprintPure, Category = "Cultivation")
    float GetTotalCultivationAttackMultiplier() const;

    UFUNCTION(BlueprintCallable, Category = "Cultivation")
    bool ConsumeSpiritEnergy(float Cost);

    UFUNCTION(BlueprintCallable, Category = "Cultivation")
    void RestoreSpiritEnergy(float Amount);
};
