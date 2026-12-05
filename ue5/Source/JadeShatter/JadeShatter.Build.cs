using UnrealBuildTool;

public class JadeShatter : ModuleRules
{
    public JadeShatter(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;

        PublicDependencyModuleNames.AddRange(new string[]
        {
            "Core",
            "CoreUObject",
            "Engine",
            "InputCore",
            "EnhancedInput",
            "GameplayAbilities",
            "GameplayTags",
            "GameplayTasks",
            "AIModule",
            "NavigationSystem",
            "Niagara",
            "UMG",
            "Slate",
            "SlateCore",
            "CommonUI",
            "CommonInput"
        });
    }
}
