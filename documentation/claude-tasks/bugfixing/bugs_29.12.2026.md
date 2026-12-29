# Bugs/feature requests:
  * After clicking the + button to create a new workspace and then selecting a programming language, an input field in the treeview appears, preceeded with the old workspace logo. 
  Bug: The appropriate icon for the program language should be used.
  * Same when adding files in the file-treeview.
  * Don't show the buttons "Dateien" and "Bibliotheken" if the current workspace is an eos-workspace.
  * If the workspace is an eos-workspace, then show two new Tabs "Klassen" and "Objekte" beside the tabs "Ausgabe" and "Gliederung":
  * Tab "Klassen"
    * Contains a dropdown-field with which you can choose a class
    * below that it renders the class as UML diagram (like in the java class diagram, always with all fields and methods; vertical lines between class identifier and fields and between fields and methods); types in pascal-style
  * Tab "Objekte":
    * contains a dropdown-field with all currently visible variables
    * if the user chooses a variable, the object it points to is rendered as object diagram below. It's field values are updated on every program step if speed is <= 20 steps/s
    * An object diagram is a rounded rectangle
      * first line: <variable identifier>: <class identifier>
      * horizontal divider line
      * then for each field a line containing: <field identifier> = <value>
  * Add an EOS API-Verzeichnis like the Java API-Verzeichnis
  
