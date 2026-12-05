#include "BossBaseCharacter.h"
#include "Engine/World.h"
#include "TimerManager.h"

ABossBaseCharacter::ABossBaseCharacter()
{
    PrimaryActorTick.bCanEverTick = true;
}

void ABossBaseCharacter::BeginPlay()
{
    Super::BeginPlay();
    CurrentHealth = MaxHealth;
    CurrentQiShield = MaxQiShield;
    OnBossVitalsChanged.Broadcast(1.0f, 1.0f);
}

void ABossBaseCharacter::ReceiveJadeStrike(float HealthDamage, float QiShieldDamage, AActor* Attacker, bool bWasParried)
{
    if (CurrentHealth <= 0.0f || CombatState == EBossCombatState::PhaseTransition)
    {
        return;
    }

    const float StaggerMultiplier = (CombatState == EBossCombatState::Staggered) ? 1.5f : 1.0f;
    CurrentHealth = FMath::Max(0.0f, CurrentHealth - HealthDamage * StaggerMultiplier);

    if (CombatState != EBossCombatState::Staggered)
    {
        const float EffectiveShieldDmg = bWasParried ? QiShieldDamage * 2.4f : QiShieldDamage;
        CurrentQiShield = FMath::Max(0.0f, CurrentQiShield - EffectiveShieldDmg);
        if (CurrentQiShield <= 0.0f)
        {
            EnterStaggeredState(4.0f);
        }
    }

    if (CurrentPhase == 1 && CurrentHealth > 0.0f && (CurrentHealth / MaxHealth) <= 0.55f)
    {
        TriggerPhaseTwoDomain();
    }

    if (CurrentHealth <= 0.0f && Attacker)
    {
        if (UCultivationComponent* Cult = Attacker->FindComponentByClass<UCultivationComponent>())
        {
            Cult->AbsorbBossSpiritCore(DroppedSpiritCore);
            Cult->GainCultivationQi(65.0f);
        }
    }

    OnBossVitalsChanged.Broadcast(CurrentHealth / MaxHealth, CurrentQiShield / MaxQiShield);
}

void ABossBaseCharacter::EnterStaggeredState(float Duration)
{
    CombatState = EBossCombatState::Staggered;
    OnBossStaggered.Broadcast(Duration);

    if (UWorld* World = GetWorld())
    {
        FTimerHandle Handle;
        World->GetTimerManager().SetTimer(Handle, this, &ABossBaseCharacter::EndStaggeredState, Duration, false);
    }
}

void ABossBaseCharacter::EndStaggeredState()
{
    if (CurrentHealth <= 0.0f) return;
    CurrentQiShield = MaxQiShield;
    CombatState = EBossCombatState::Idle;
    OnBossVitalsChanged.Broadcast(CurrentHealth / MaxHealth, 1.0f);
}

void ABossBaseCharacter::TriggerPhaseTwoDomain()
{
    CurrentPhase = 2;
    CombatState = EBossCombatState::PhaseTransition;
    OnBossPhaseChanged.Broadcast(CurrentPhase);

    if (UWorld* World = GetWorld())
    {
        FTimerHandle Handle;
        TWeakObjectPtr<ABossBaseCharacter> WeakThis(this);
        World->GetTimerManager().SetTimer(Handle, [WeakThis]()
        {
            if (WeakThis.IsValid() && WeakThis->CurrentHealth > 0.0f)
            {
                WeakThis->CombatState = EBossCombatState::Idle;
            }
        }, 1.2f, false);
    }
}
