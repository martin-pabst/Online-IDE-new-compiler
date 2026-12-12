# Overhaul sprite manager
In the full version users can upload png files for later usage as sprites. They are managed as "sprite libraries" which each contain a set of sprites. Each sprite has a sprite-library wide unique index. The functionality to upload/manage the sprites is called "sprite manager". It is accessible from the main menu via 

The UI of the sprite manager is outdated and needs to be overhauled. The new UI should be more intuitive and user-friendly, allowing users to easily upload, organize, and manage their sprite libraries.

You find the old UI implementation in file @src\client\spritemanager\SpriteManager.ts. Please write a new implementation. If you create more than one sourcecode file, please store them in a new folder.