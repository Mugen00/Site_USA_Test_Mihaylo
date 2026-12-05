#include "BossArchetypeController.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"

ABossArchetypeController::ABossArchetypeController()
{
    PrimaryActorTick.bCanEverTick = true;
}

void ABossArchetypeController::OnPossess(APawn* InPawn)
{
    Super::OnPossess(InPawn);
    DecisionCooldown = 0.8f;
}

void ABossArchetypeController::Tick(float DeltaTime)
{
    Super::Tick(DeltaTime);

    ABossBaseCharacter* Boss = Cast<ABossBaseCharacter>(GetPawn());
    APawn* PlayerPawn = UGameplayStatics::GetPlayerPawn(GetWorld(), 0);
    if (!Boss || !PlayerPawn || Boss->CurrentHealth <= 0.0f)
    {
        return;
    }

    if (Boss->CombatState == EBossCombatState::Staggered || Boss->CombatState == EBossCombatState::PhaseTransition)
    {
        return;
    }

    DecisionCooldown -= DeltaTime;
    if (DecisionCooldown <= 0.0f && Boss->CombatState == EBossCombatState::Idle)
    {
        ExecuteArchetypeDecision(Boss, PlayerPawn);
    }
}

void ABossArchetypeController::ExecuteArchetypeDecision(ABossBaseCharacter* Boss, APawn* PlayerPawn)
{
    const float Distance = FVector::Dist(Boss->GetActorLocation(), PlayerPawn->GetActorLocation());
    const EBossPatternId NextPattern = SelectNextPattern(Distance, Boss->CurrentPhase, Boss->Archetype);

    // Move closer or reposition based on archetype preference, then dispatch GAS/Animation Montage
    switch (Boss->Archetype)
    {
    case EBossArchetype::AgileDuelist:
        if (Distance > 450.0f) MoveToActor(PlayerPawn, 200.0f);
        DecisionCooldown = (Boss->CurrentPhase >= 2) ? 1.1f : 1.5f;
        break;
    case EBossArchetype::ColossalBeast:
        if (Distance > 550.0f) MoveToActor(PlayerPawn, 280.0f);
        DecisionCooldown = (Boss->CurrentPhase >= 2) ? 1.7f : 2.2f;
        break;
    case EBossArchetype::FormationMaster:
        // Prefers mid-to-long range Bagua nodes rather than brawling
        DecisionCooldown = (Boss->CurrentPhase >= 2) ? 1.4f : 1.9f;
        break;
    }

    (void)NextPattern; // Hooked into Behavior Tree Blackboard / Montage dispatcher in UE5 Editor
}

EBossPatternId ABossArchetypeController::SelectNextPattern(float DistanceToPlayer, int32 Phase, EBossArchetype Archetype)
{
    PatternCycleIndex = (PatternCycleIndex + 1) % 3;

    switch (Archetype)
    {
    case EBossArchetype::AgileDuelist:
        if (Phase >= 2 && PatternCycleIndex == 2) return EBossPatternId::DuelistPhantomClone;
        return (DistanceToPlayer < 350.0f) ? EBossPatternId::DuelistFlashCombo : EBossPatternId::DuelistShadowBackstep;

    case EBossArchetype::ColossalBeast:
        if (Phase >= 2 && PatternCycleIndex == 2) return EBossPatternId::ColossusLavaEruption;
        return (DistanceToPlayer > 520.0f) ? EBossPatternId::ColossusMoltenCharge : EBossPatternId::ColossusEarthShatter;

    case EBossArchetype::FormationMaster:
    default:
        if (Phase >= 2 && PatternCycleIndex == 2) return EBossPatternId::FormationGravityDomain;
        return (DistanceToPlayer < 400.0f) ? EBossPatternId::FormationBaguaTeleport : EBossPatternId::FormationTalismanBarrage;
    }
}
