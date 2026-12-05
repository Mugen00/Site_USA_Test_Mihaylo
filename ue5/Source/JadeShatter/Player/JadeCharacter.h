#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "AbilitySystemInterface.h"
#include "InputActionValue.h"
#include "../Cultivation/CultivationComponent.h"
#include "../Combat/CombatStyleComponent.h"
#include "JadeCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UAbilitySystemComponent;
class UInputMappingContext;
class UInputAction;
class UAnimMontage;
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
    USpringArmComponent* CameraBoom;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Camera")
    UCameraComponent* FollowCamera;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Gameplay")
    UAbilitySystemComponent* AbilitySystemComponent;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Gameplay|Cultivation")
    UCultivationComponent* CultivationComp;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Gameplay|Combat")
    UCombatStyleComponent* CombatStyleComp;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    UInputMappingContext* DefaultMappingContext;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    UInputAction* MoveAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    UInputAction* LookAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    UInputAction* JumpAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    UInputAction* GhoststepAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    UInputAction* LightAttackAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    UInputAction* HeavyAttackAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    UInputAction* ParryAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    UInputAction* SwitchWeaponAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    UInputAction* CycleElementAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    UInputAction* DomainAwakeningAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Input")
    UInputAction* LockOnAction;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    TArray<UAnimMontage*> UnarmedComboMontages;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    TArray<UAnimMontage*> KatanaComboMontages;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    TArray<UAnimMontage*> TonfaComboMontages;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    TArray<UAnimMontage*> SaiComboMontages;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    TArray<UAnimMontage*> GuandaoComboMontages;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    TArray<UAnimMontage*> LightComboMontages;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    UAnimMontage* HeavyLauncherMontage;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    UAnimMontage* GhoststepMontage;

    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly, Category = "Combat|Montages")
    UAnimMontage* ParryMontage;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Combat|Weapons")
    UStaticMeshComponent* WeaponKatanaMesh;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Combat|Weapons")
    UStaticMeshComponent* WeaponTonfaRMesh;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Combat|Weapons")
    UStaticMeshComponent* WeaponTonfaLMesh;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Combat|Weapons")
    UStaticMeshComponent* WeaponSaiRMesh;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Combat|Weapons")
    UStaticMeshComponent* WeaponSaiLMesh;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Combat|Weapons")
    UStaticMeshComponent* WeaponGuandaoMesh;

    UPROPERTY(BlueprintReadOnly, Category = "Combat|LockOn")
    AActor* LockedTarget = nullptr;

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
    bool bParryWindowActive = false;
    bool bGhoststepIFrameActive = false;

    void ExecuteMeleeTrace(float BaseDmg, float StaggerDmg, float Range, bool bLauncher);
};
