#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "AbilitySystemInterface.h"
#include "InputActionValue.h"
#include "Cultivation/CultivationComponent.h"
#include "Combat/CombatStyleComponent.h"
#include "JadeCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UAbilitySystemComponent;
class UInputMappingContext;
class UInputAction;
class UAnimMontage;
class UAnimSequence;
class ABossBaseCharacter;

UCLASS()
class JADESHATTER_API AJadeCharacter : public ACharacter, public IAbilitySystemInterface
{
    GENERATED_BODY()

public:
    AJadeCharacter();

    virtual void Tick(float DeltaTime) override;
    virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
    virtual UAbilitySystemComponent* GetAbilitySystemComponent() const override;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera")
    TObjectPtr<USpringArmComponent> CameraBoom;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera")
    TObjectPtr<UCameraComponent> FollowCamera;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Gameplay")
    TObjectPtr<UAbilitySystemComponent> AbilitySystemComponent;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Gameplay|Cultivation")
    TObjectPtr<UCultivationComponent> CultivationComp;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Gameplay|Combat")
    TObjectPtr<UCombatStyleComponent> CombatStyleComp;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    TObjectPtr<UInputMappingContext> DefaultMappingContext;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    TObjectPtr<UInputAction> MoveAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    TObjectPtr<UInputAction> LookAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    TObjectPtr<UInputAction> JumpAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    TObjectPtr<UInputAction> GhoststepAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    TObjectPtr<UInputAction> LightAttackAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    TObjectPtr<UInputAction> HeavyAttackAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    TObjectPtr<UInputAction> ParryAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    TObjectPtr<UInputAction> SwitchWeaponAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    TObjectPtr<UInputAction> CycleElementAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    TObjectPtr<UInputAction> DomainAwakeningAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    TObjectPtr<UInputAction> LockOnAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    TArray<TObjectPtr<UAnimMontage>> UnarmedComboMontages;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    TArray<TObjectPtr<UAnimMontage>> KatanaComboMontages;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    TArray<TObjectPtr<UAnimMontage>> TonfaComboMontages;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    TArray<TObjectPtr<UAnimMontage>> SaiComboMontages;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    TArray<TObjectPtr<UAnimMontage>> GuandaoComboMontages;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    TArray<TObjectPtr<UAnimMontage>> LightComboMontages;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    TObjectPtr<UAnimMontage> HeavyLauncherMontage;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    TObjectPtr<UAnimMontage> GhoststepMontage;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    TObjectPtr<UAnimMontage> ParryMontage;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Sequences")
    TObjectPtr<UAnimSequence> IdleAnim;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Sequences")
    TObjectPtr<UAnimSequence> RunAnim;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Sequences")
    TObjectPtr<UAnimSequence> GhoststepAnim;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Sequences")
    TObjectPtr<UAnimSequence> ParryAnim;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Sequences")
    TArray<TObjectPtr<UAnimSequence>> UnarmedComboAnims;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Sequences")
    TArray<TObjectPtr<UAnimSequence>> KatanaComboAnims;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Sequences")
    TArray<TObjectPtr<UAnimSequence>> TonfaComboAnims;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Sequences")
    TArray<TObjectPtr<UAnimSequence>> SaiComboAnims;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Sequences")
    TArray<TObjectPtr<UAnimSequence>> GuandaoComboAnims;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Combat|Weapons")
    TObjectPtr<UStaticMeshComponent> WeaponKatanaMesh;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Combat|Weapons")
    TObjectPtr<UStaticMeshComponent> WeaponTonfaRMesh;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Combat|Weapons")
    TObjectPtr<UStaticMeshComponent> WeaponTonfaLMesh;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Combat|Weapons")
    TObjectPtr<UStaticMeshComponent> WeaponSaiRMesh;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Combat|Weapons")
    TObjectPtr<UStaticMeshComponent> WeaponSaiLMesh;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Combat|Weapons")
    TObjectPtr<UStaticMeshComponent> WeaponGuandaoMesh;

    UPROPERTY(BlueprintReadOnly, Category = "Combat|LockOn")
    TObjectPtr<AActor> LockedTarget = nullptr;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Combat|LockOn")
    float LockOnRange = 2200.0f;

    UFUNCTION(BlueprintCallable, Category = "Combat")
    void PerformGhoststep();

    UFUNCTION(BlueprintCallable, Category = "Combat")
    void PerformLightCombo();

    UFUNCTION(BlueprintCallable, Category = "Combat")
    void PerformHeavyLauncher();

    UFUNCTION(BlueprintCallable, Category = "Combat")
    void PerformParry();

    UFUNCTION(BlueprintCallable, Category = "Combat")
    void CycleSpiritWeapon();

    UFUNCTION(BlueprintCallable, Category = "Combat")
    void CycleHeavenlyElement();

    UFUNCTION(BlueprintCallable, Category = "Combat")
    void ToggleLockOn();

protected:
    virtual void BeginPlay() override;
    void Move(const FInputActionValue& Value);
    void Look(const FInputActionValue& Value);
    void HandleQinggongJump();

private:
    int32 ComboStepIndex = 0;
    float ComboResetTimer = 0.0f;
    float ActionAnimLockTimer = 0.0f;
    bool bIsPlayingIdleFallback = false;
    bool bIsPlayingRunFallback = false;
    bool bParryWindowActive = false;
    bool bGhoststepIFrameActive = false;

    void LoadDefaultAnimSequences();
    void PlaySequenceFallback(UAnimSequence* Seq, float Rate = 1.0f);
    void ExecuteMeleeTrace(float BaseDmg, float StaggerDmg, float Range, bool bLauncher);
};
