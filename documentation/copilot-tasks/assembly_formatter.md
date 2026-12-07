# repair assembly formatter
The assembly formatter (@AssemblyFormatter.ts) works as follows:
  * It measures the length of the longest label before code and sets it (plus 2) as the default code indent level
  * It measures the length of the longest label before a pseudo directive and sets it (plus 2) as the default pseudo directive indent level
  * It indents all lines by these maximum indent levels.


Please implement these changes:
  * set one common maximum indent level for code and pseudo directives.
  * if this indent level is > 8, then set it as 8.
  * if the cursor is at the beginning of a line and he presses tab, then the cursor should move right to the common maximum indent level. 
  * create a setting to turn on/off auto-indentation in assembly language (default: on) (setting-group SettingsMessages.AssemblyName in SettingsMetadata.ts)
  * create a setting for maximum auto indentation in assembly language (the 8 three lines above...). Possible values: "None", 1, 2, 3, 4, 5, 6, 7, 8, 9, 10; default : 8 (setting-group SettingsMessages.AssemblyName in SettingsMetadata.ts)
  * 

