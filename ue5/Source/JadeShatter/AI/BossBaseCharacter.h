#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "../Cultivation/CultivationComponent.h"
#include "BossBaseCharacter.generated.h"

UENUM(BlueprintType)
enum class EBossArchetype : uint8
{
    AgileDuelist     UMETA(DisplayName = "Agile Cultivator Duelist (Дуэлянт)"),
    ColossalBeast    UMETA(DisplayName = "Colossal Spirit Beast (Колоссальный Зверь)"),
    FormationMaster  UMETA(DisplayName = "Formation & Domain Master (Мастер Формаций)")
};

UENUM(BlueprintType)
enum class EBossCombatState : uint8
{
    Idle,
    Repositioning,
    Telegraphing,
    Attacking,
    Recovering,
    Staggered,
    PhaseTransition
};

DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FOnBossVitalsChanged, float, HealthRatio, float, QiShieldRatio);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnBossPhaseChanged, int32, NewPhase);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnBossStaggered, float, StaggerDuration);

UCLASS()
class JADESHATTER_API ABossBaseCharacter : public ACharacter
{
    GENERATED_BODY()

public:
    ABossBaseCharacter();

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Boss|Identity")
    FText BossTitle;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Boss|Identity")
    EBossArchetype Archetype = EBossArchetype::AgileDuelist;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Boss|Vitals")
    float MaxHealth = 2400.0f;

    UPROPERTY(BlueprintReadOnly, Category = "Boss|Vitals")
    float CurrentHealth = 2400.0f;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Boss|Vitals")
    float MaxQiShield = 100.0f;

    UPROPERTY(BlueprintReadOnly, Category = "Boss|Vitals")
    float CurrentQiShield = 100.0f;

    UPROPERTY(BlueprintReadOnly, Category = "Boss|State")
    int32 CurrentPhase = 1;

    UPROPERTY(BlueprintReadOnly, Category = "Boss|State")
    EBossCombatState CombatState = EBossCombatState::Idle;

    UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Boss|Reward")
    FSpiritCoreData DroppedSpiritCore;

    UPROPERTY(BlueprintAssignable)
    FOnBossVitalsChanged OnBossVitalsChanged;

    UPROPERTY(BlueprintAssignable)
    FOnBossPhaseChanged OnBossPhaseChanged;

    UPROPERTY(BlueprintAssignable)
    FOnBossStaggered OnBossStaggered;

    UFUNCTION(BlueprintCallable, Category = "Boss|Combat")
    void ReceiveJadeStrike(float HealthDamage, float QiShieldDamage, AActor* Attacker, bool bWasParried = false);

    UFUNCTION(BlueprintCallable, Category = "Boss|Combat")
    void EnterStaggeredState(float Duration = 4.0f);

    UFUNCTION(BlueprintCallable, Category = "Boss|Combat")
    void TriggerPhaseTwoDomain();

protected:
    virtual void BeginPlay() override;

private:
    void EndStaggeredState();
};
