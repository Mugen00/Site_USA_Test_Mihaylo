#pragma once

#include "CoreMinimal.h"
#include "AIController.h"
#include "BossBaseCharacter.h"
#include "BossArchetypeController.generated.h"

UENUM(BlueprintType)
enum class EBossPatternId : uint8
{
    DuelistFlashCombo,
    DuelistShadowBackstep,
    DuelistPhantomClone,
    ColossusEarthShatter,
    ColossusMoltenCharge,
    ColossusLavaEruption,
    FormationBaguaTeleport,
    FormationTalismanBarrage,
    FormationGravityDomain
};

UCLASS()
class JADESHATTER_API ABossArchetypeController : public AAIController
{
    GENERATED_BODY()

public:
    ABossArchetypeController();

    virtual void Tick(float DeltaTime) override;

    UFUNCTION(BlueprintCallable, Category = "Boss|AI")
    EBossPatternId SelectNextPattern(float DistanceToPlayer, int32 Phase, EBossArchetype Archetype);

protected:
    virtual void OnPossess(APawn* InPawn) override;

private:
    float DecisionCooldown = 0.0f;
    int32 PatternCycleIndex = 0;

    void ExecuteArchetypeDecision(ABossBaseCharacter* Boss, APawn* PlayerPawn);
};
