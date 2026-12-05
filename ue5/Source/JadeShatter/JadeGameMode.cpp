#include "JadeGameMode.h"
#include "Player/JadeCharacter.h"

AJadeGameMode::AJadeGameMode()
{
    DefaultPawnClass = AJadeCharacter::StaticClass();
}
