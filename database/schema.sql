-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: localhost    Database: smart_medical_inventory
-- ------------------------------------------------------
-- Server version	8.0.46

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `smart_medical_inventory`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `smart_medical_inventory` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;

USE `smart_medical_inventory`;

--
-- Table structure for table `categories`
--

DROP TABLE IF EXISTS `categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `categories` (
  `CategoryID` bigint unsigned NOT NULL AUTO_INCREMENT,
  `CategoryName` varchar(100) NOT NULL,
  `Description` text,
  `Status` enum('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  PRIMARY KEY (`CategoryID`),
  UNIQUE KEY `uq_categories_name` (`CategoryName`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `customer_order_items`
--

DROP TABLE IF EXISTS `customer_order_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `customer_order_items` (
  `OrderItemID` bigint unsigned NOT NULL AUTO_INCREMENT,
  `OrderID` bigint unsigned NOT NULL,
  `MedicineID` bigint unsigned NOT NULL,
  `Quantity` int unsigned NOT NULL,
  `UnitPrice` decimal(12,2) NOT NULL,
  `Discount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `TotalPrice` decimal(14,2) GENERATED ALWAYS AS (((`Quantity` * `UnitPrice`) - `Discount`)) STORED,
  PRIMARY KEY (`OrderItemID`),
  KEY `fk_order_items_order` (`OrderID`),
  KEY `idx_order_items_medicine` (`MedicineID`),
  CONSTRAINT `fk_order_items_medicine` FOREIGN KEY (`MedicineID`) REFERENCES `medicines` (`MedicineID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_order_items_order` FOREIGN KEY (`OrderID`) REFERENCES `customer_orders` (`OrderID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_order_item_discount` CHECK (((`Discount` >= 0) and (`Discount` <= (`Quantity` * `UnitPrice`)))),
  CONSTRAINT `chk_order_item_price` CHECK ((`UnitPrice` >= 0)),
  CONSTRAINT `chk_order_item_quantity` CHECK ((`Quantity` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=22 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `customer_order_stock_allocations`
--

DROP TABLE IF EXISTS `customer_order_stock_allocations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `customer_order_stock_allocations` (
  `AllocationID` bigint unsigned NOT NULL AUTO_INCREMENT,
  `OrderItemID` bigint unsigned NOT NULL,
  `StockID` bigint unsigned NOT NULL,
  `Quantity` int unsigned NOT NULL,
  PRIMARY KEY (`AllocationID`),
  UNIQUE KEY `uq_order_item_stock` (`OrderItemID`,`StockID`),
  KEY `idx_allocation_stock` (`StockID`),
  CONSTRAINT `fk_allocation_order_item` FOREIGN KEY (`OrderItemID`) REFERENCES `customer_order_items` (`OrderItemID`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_allocation_stock` FOREIGN KEY (`StockID`) REFERENCES `stock` (`StockID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_allocation_quantity` CHECK ((`Quantity` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `customer_orders`
--

DROP TABLE IF EXISTS `customer_orders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `customer_orders` (
  `OrderID` bigint unsigned NOT NULL AUTO_INCREMENT,
  `CustomerID` bigint unsigned NOT NULL,
  `OrderDate` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `OrderStatus` enum('PLACED','CONFIRMED','PROCESSING','READY','COMPLETED','CANCELLED','REJECTED') NOT NULL DEFAULT 'PLACED',
  `PaymentStatus` enum('PENDING','PAID','FAILED','REFUNDED') NOT NULL DEFAULT 'PENDING',
  `PaymentMode` enum('CASH','CARD','UPI','BANK') DEFAULT NULL,
  `DeliveryAddress` text NOT NULL,
  `CustomerNotes` text,
  `PharmacistNotes` text,
  `UpdatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `DeliveryFee` decimal(10,2) NOT NULL DEFAULT '0.00',
  `HandlingFee` decimal(10,2) NOT NULL DEFAULT '0.00',
  PRIMARY KEY (`OrderID`),
  KEY `idx_customer_orders_customer` (`CustomerID`),
  KEY `idx_customer_orders_status_date` (`OrderStatus`,`OrderDate`),
  CONSTRAINT `fk_customer_orders_customer` FOREIGN KEY (`CustomerID`) REFERENCES `customers` (`CustomerID`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `customer_wishlist`
--

DROP TABLE IF EXISTS `customer_wishlist`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `customer_wishlist` (
  `WishlistID` bigint unsigned NOT NULL AUTO_INCREMENT,
  `CustomerID` bigint unsigned NOT NULL,
  `MedicineID` bigint unsigned NOT NULL,
  `SavedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`WishlistID`),
  UNIQUE KEY `uq_customer_wishlist` (`CustomerID`,`MedicineID`),
  KEY `idx_wishlist_medicine` (`MedicineID`),
  CONSTRAINT `fk_wishlist_customer` FOREIGN KEY (`CustomerID`) REFERENCES `customers` (`CustomerID`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_wishlist_medicine` FOREIGN KEY (`MedicineID`) REFERENCES `medicines` (`MedicineID`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `customers`
--

DROP TABLE IF EXISTS `customers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `customers` (
  `CustomerID` bigint unsigned NOT NULL AUTO_INCREMENT,
  `UserID` bigint unsigned DEFAULT NULL,
  `CustomerName` varchar(150) NOT NULL,
  `Email` varchar(150) DEFAULT NULL,
  `Phone` varchar(20) DEFAULT NULL,
  `Type` enum('REGULAR','WALK_IN') NOT NULL DEFAULT 'REGULAR',
  `Status` enum('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  `DateOfBirth` date DEFAULT NULL,
  `AddressLine` text,
  `City` varchar(100) DEFAULT NULL,
  `State` varchar(100) DEFAULT NULL,
  `PostalCode` varchar(15) DEFAULT NULL,
  PRIMARY KEY (`CustomerID`),
  UNIQUE KEY `uq_customers_user` (`UserID`),
  UNIQUE KEY `uq_customers_phone` (`Phone`),
  CONSTRAINT `fk_customers_user` FOREIGN KEY (`UserID`) REFERENCES `users` (`UserID`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `medicines`
--

DROP TABLE IF EXISTS `medicines`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `medicines` (
  `MedicineID` bigint unsigned NOT NULL AUTO_INCREMENT,
  `CategoryID` bigint unsigned NOT NULL,
  `MedicineName` varchar(180) NOT NULL,
  `GenericName` varchar(180) DEFAULT NULL,
  `Manufacturer` varchar(150) DEFAULT NULL,
  `Strength` varchar(60) DEFAULT NULL,
  `DosageForm` varchar(60) DEFAULT NULL,
  `Unit` varchar(30) NOT NULL DEFAULT 'unit',
  `SellingPrice` decimal(12,2) NOT NULL,
  `ReorderLevel` int unsigned NOT NULL DEFAULT '10',
  `StorageCondition` varchar(180) DEFAULT NULL,
  `Description` text,
  `Status` enum('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  PRIMARY KEY (`MedicineID`),
  KEY `idx_medicines_name` (`MedicineName`),
  KEY `idx_medicines_category` (`CategoryID`),
  CONSTRAINT `fk_medicines_category` FOREIGN KEY (`CategoryID`) REFERENCES `categories` (`CategoryID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_medicines_selling_price` CHECK ((`SellingPrice` >= 0))
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `purchase_items`
--

DROP TABLE IF EXISTS `purchase_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchase_items` (
  `PurchaseItemID` bigint unsigned NOT NULL AUTO_INCREMENT,
  `PurchaseID` bigint unsigned NOT NULL,
  `StockID` bigint unsigned NOT NULL,
  `Quantity` int unsigned NOT NULL,
  `PurchaseRate` decimal(12,2) NOT NULL,
  `Discount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `TotalPrice` decimal(14,2) GENERATED ALWAYS AS (((`Quantity` * `PurchaseRate`) - `Discount`)) STORED,
  PRIMARY KEY (`PurchaseItemID`),
  UNIQUE KEY `uq_purchase_item_batch` (`PurchaseID`,`StockID`),
  KEY `idx_purchase_items_stock` (`StockID`),
  CONSTRAINT `fk_purchase_items_purchase` FOREIGN KEY (`PurchaseID`) REFERENCES `purchases` (`PurchaseID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_purchase_items_stock` FOREIGN KEY (`StockID`) REFERENCES `stock` (`StockID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_purchase_item_discount` CHECK (((`Discount` >= 0) and (`Discount` <= (`Quantity` * `PurchaseRate`)))),
  CONSTRAINT `chk_purchase_item_quantity` CHECK ((`Quantity` > 0)),
  CONSTRAINT `chk_purchase_item_rate` CHECK ((`PurchaseRate` >= 0))
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `purchases`
--

DROP TABLE IF EXISTS `purchases`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchases` (
  `PurchaseID` bigint unsigned NOT NULL AUTO_INCREMENT,
  `SupplierID` bigint unsigned NOT NULL,
  `UserID` bigint unsigned NOT NULL,
  `PurchaseDate` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `InvoiceNo` varchar(100) DEFAULT NULL,
  `PaymentMode` enum('CASH','CARD','UPI','BANK','CREDIT') NOT NULL,
  `Notes` text,
  PRIMARY KEY (`PurchaseID`),
  UNIQUE KEY `uq_purchase_supplier_invoice` (`SupplierID`,`InvoiceNo`),
  KEY `fk_purchases_user` (`UserID`),
  KEY `idx_purchases_date` (`PurchaseDate`),
  CONSTRAINT `fk_purchases_supplier` FOREIGN KEY (`SupplierID`) REFERENCES `suppliers` (`SupplierID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_purchases_user` FOREIGN KEY (`UserID`) REFERENCES `users` (`UserID`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `sales`
--

DROP TABLE IF EXISTS `sales`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sales` (
  `SaleID` bigint unsigned NOT NULL AUTO_INCREMENT,
  `CustomerID` bigint unsigned DEFAULT NULL,
  `CustomerName` varchar(150) DEFAULT NULL,
  `CustomerPhone` varchar(20) DEFAULT NULL,
  `UserID` bigint unsigned NOT NULL,
  `SaleDate` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `PaymentMode` enum('CASH','CARD','UPI','BANK') NOT NULL,
  `Notes` text,
  `OrderID` bigint unsigned DEFAULT NULL,
  PRIMARY KEY (`SaleID`),
  UNIQUE KEY `uq_sales_order` (`OrderID`),
  KEY `fk_sales_user` (`UserID`),
  KEY `idx_sales_date` (`SaleDate`),
  KEY `idx_sales_customer` (`CustomerID`),
  CONSTRAINT `fk_sales_customer` FOREIGN KEY (`CustomerID`) REFERENCES `customers` (`CustomerID`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_sales_order` FOREIGN KEY (`OrderID`) REFERENCES `customer_orders` (`OrderID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_sales_user` FOREIGN KEY (`UserID`) REFERENCES `users` (`UserID`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `sales_items`
--

DROP TABLE IF EXISTS `sales_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sales_items` (
  `SaleItemID` bigint unsigned NOT NULL AUTO_INCREMENT,
  `SaleID` bigint unsigned NOT NULL,
  `StockID` bigint unsigned NOT NULL,
  `Quantity` int unsigned NOT NULL,
  `SaleRate` decimal(12,2) NOT NULL,
  `Discount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `TotalPrice` decimal(14,2) GENERATED ALWAYS AS (((`Quantity` * `SaleRate`) - `Discount`)) STORED,
  PRIMARY KEY (`SaleItemID`),
  UNIQUE KEY `uq_sales_item_batch` (`SaleID`,`StockID`),
  KEY `idx_sales_items_stock` (`StockID`),
  CONSTRAINT `fk_sales_items_sale` FOREIGN KEY (`SaleID`) REFERENCES `sales` (`SaleID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_sales_items_stock` FOREIGN KEY (`StockID`) REFERENCES `stock` (`StockID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_sales_item_discount` CHECK (((`Discount` >= 0) and (`Discount` <= (`Quantity` * `SaleRate`)))),
  CONSTRAINT `chk_sales_item_quantity` CHECK ((`Quantity` > 0)),
  CONSTRAINT `chk_sales_item_rate` CHECK ((`SaleRate` >= 0))
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `stock`
--

DROP TABLE IF EXISTS `stock`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stock` (
  `StockID` bigint unsigned NOT NULL AUTO_INCREMENT,
  `MedicineID` bigint unsigned NOT NULL,
  `BatchNo` varchar(80) NOT NULL,
  `InventoryBatchCode` char(6) NOT NULL,
  `ManufactureDate` date DEFAULT NULL,
  `ExpiryDate` date NOT NULL,
  `Quantity` int unsigned NOT NULL DEFAULT '0',
  `LastUpdated` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`StockID`),
  UNIQUE KEY `uq_stock_medicine_batch` (`MedicineID`,`BatchNo`),
  UNIQUE KEY `uq_stock_inventory_batch_code` (`InventoryBatchCode`),
  KEY `idx_stock_expiry` (`ExpiryDate`),
  KEY `idx_stock_medicine_quantity` (`MedicineID`,`Quantity`),
  CONSTRAINT `fk_stock_medicine` FOREIGN KEY (`MedicineID`) REFERENCES `medicines` (`MedicineID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_stock_expiry` CHECK (((`ManufactureDate` is null) or (`ExpiryDate` >= `ManufactureDate`))),
  CONSTRAINT `chk_stock_inventory_batch_code` CHECK (regexp_like(`InventoryBatchCode`,_cp850'^[0-9]{6}$'))
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = cp850 */ ;
/*!50003 SET character_set_results = cp850 */ ;
/*!50003 SET collation_connection  = cp850_general_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
/*!50003 CREATE*/ /*!50017 DEFINER=`root`@`localhost`*/ /*!50003 TRIGGER `trg_stock_quantity_audit` AFTER UPDATE ON `stock` FOR EACH ROW BEGIN
    IF OLD.Quantity <> NEW.Quantity THEN
        INSERT INTO stock_audit (
            StockID,
            OldQuantity,
            NewQuantity
        )
        VALUES (
            NEW.StockID,
            OLD.Quantity,
            NEW.Quantity
        );
    END IF;
END */;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Table structure for table `stock_adjustments`
--

DROP TABLE IF EXISTS `stock_adjustments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stock_adjustments` (
  `AdjustmentID` bigint unsigned NOT NULL AUTO_INCREMENT,
  `StockID` bigint unsigned NOT NULL,
  `UserID` bigint unsigned NOT NULL,
  `QuantityChange` int NOT NULL,
  `Reason` varchar(180) NOT NULL,
  `AdjustmentDate` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `Remarks` text,
  PRIMARY KEY (`AdjustmentID`),
  KEY `fk_stock_adjustments_stock` (`StockID`),
  KEY `idx_adjustments_date` (`AdjustmentDate`),
  KEY `idx_adjustments_user` (`UserID`),
  CONSTRAINT `fk_stock_adjustments_stock` FOREIGN KEY (`StockID`) REFERENCES `stock` (`StockID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_stock_adjustments_user` FOREIGN KEY (`UserID`) REFERENCES `users` (`UserID`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_adjustment_nonzero` CHECK ((`QuantityChange` <> 0))
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `stock_audit`
--

DROP TABLE IF EXISTS `stock_audit`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stock_audit` (
  `AuditID` bigint unsigned NOT NULL AUTO_INCREMENT,
  `StockID` bigint unsigned NOT NULL,
  `OldQuantity` int unsigned NOT NULL,
  `NewQuantity` int unsigned NOT NULL,
  `ChangeDate` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`AuditID`),
  KEY `idx_stock_audit_stock` (`StockID`),
  KEY `idx_stock_audit_date` (`ChangeDate`)
) ENGINE=InnoDB AUTO_INCREMENT=18 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `suppliers`
--

DROP TABLE IF EXISTS `suppliers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `suppliers` (
  `SupplierID` bigint unsigned NOT NULL AUTO_INCREMENT,
  `SupplierName` varchar(150) NOT NULL,
  `ContactPerson` varchar(100) DEFAULT NULL,
  `Phone` varchar(20) DEFAULT NULL,
  `Email` varchar(150) DEFAULT NULL,
  `Address` text,
  `Status` enum('ACTIVE','INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  PRIMARY KEY (`SupplierID`),
  UNIQUE KEY `uq_suppliers_email` (`Email`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `UserID` bigint unsigned NOT NULL AUTO_INCREMENT,
  `Username` varchar(60) NOT NULL,
  `PasswordHash` varchar(255) NOT NULL,
  `FullName` varchar(150) NOT NULL,
  `Email` varchar(150) NOT NULL,
  `Phone` varchar(20) DEFAULT NULL,
  `Role` varchar(20) NOT NULL,
  `Status` enum('ACTIVE','INACTIVE','LOCKED') NOT NULL DEFAULT 'ACTIVE',
  `CreatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`UserID`),
  UNIQUE KEY `uq_users_username` (`Username`),
  UNIQUE KEY `uq_users_email` (`Email`),
  UNIQUE KEY `uq_users_phone` (`Phone`),
  CONSTRAINT `chk_users_role` CHECK ((`Role` in (_utf8mb4'ADMIN',_utf8mb4'PHARMACIST',_utf8mb4'CUSTOMER')))
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Temporary view structure for view `v_customer_order_totals`
--

DROP TABLE IF EXISTS `v_customer_order_totals`;
/*!50001 DROP VIEW IF EXISTS `v_customer_order_totals`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `v_customer_order_totals` AS SELECT 
 1 AS `OrderID`,
 1 AS `CustomerID`,
 1 AS `OrderDate`,
 1 AS `OrderStatus`,
 1 AS `PaymentStatus`,
 1 AS `PaymentMode`,
 1 AS `TotalAmount`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `v_purchase_totals`
--

DROP TABLE IF EXISTS `v_purchase_totals`;
/*!50001 DROP VIEW IF EXISTS `v_purchase_totals`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `v_purchase_totals` AS SELECT 
 1 AS `PurchaseID`,
 1 AS `SupplierID`,
 1 AS `UserID`,
 1 AS `PurchaseDate`,
 1 AS `InvoiceNo`,
 1 AS `PaymentMode`,
 1 AS `TotalAmount`*/;
SET character_set_client = @saved_cs_client;

--
-- Temporary view structure for view `v_sales_totals`
--

DROP TABLE IF EXISTS `v_sales_totals`;
/*!50001 DROP VIEW IF EXISTS `v_sales_totals`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `v_sales_totals` AS SELECT 
 1 AS `SaleID`,
 1 AS `CustomerID`,
 1 AS `UserID`,
 1 AS `SaleDate`,
 1 AS `PaymentMode`,
 1 AS `TotalAmount`*/;
SET character_set_client = @saved_cs_client;

--
-- Dumping routines for database 'smart_medical_inventory'
--
/*!50003 DROP PROCEDURE IF EXISTS `sp_inventory_summary` */;
/*!50003 SET @saved_cs_client      = @@character_set_client */ ;
/*!50003 SET @saved_cs_results     = @@character_set_results */ ;
/*!50003 SET @saved_col_connection = @@collation_connection */ ;
/*!50003 SET character_set_client  = cp850 */ ;
/*!50003 SET character_set_results = cp850 */ ;
/*!50003 SET collation_connection  = cp850_general_ci */ ;
/*!50003 SET @saved_sql_mode       = @@sql_mode */ ;
/*!50003 SET sql_mode              = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION' */ ;
DELIMITER ;;
CREATE DEFINER=`root`@`localhost` PROCEDURE `sp_inventory_summary`()
BEGIN
    SELECT
        (SELECT COUNT(*)
         FROM medicines
         WHERE Status = 'ACTIVE') AS TotalMedicines,

        (SELECT COALESCE(SUM(s.Quantity), 0)
         FROM stock s
         INNER JOIN medicines m
             ON s.MedicineID = m.MedicineID
         WHERE m.Status = 'ACTIVE') AS TotalStockQuantity,

        (SELECT COUNT(*)
         FROM (
             SELECT
                 m.MedicineID,
                 m.ReorderLevel,
                 COALESCE(SUM(s.Quantity), 0) AS AvailableQuantity
             FROM medicines m
             LEFT JOIN stock s
                 ON m.MedicineID = s.MedicineID
             WHERE m.Status = 'ACTIVE'
             GROUP BY m.MedicineID, m.ReorderLevel
             HAVING AvailableQuantity <= m.ReorderLevel
         ) AS low_stock) AS LowStockMedicines,

        (SELECT COUNT(*)
         FROM stock s
         INNER JOIN medicines m
             ON s.MedicineID = m.MedicineID
         WHERE m.Status = 'ACTIVE'
           AND s.ExpiryDate < CURDATE()
           AND s.Quantity > 0) AS ExpiredBatches,

        (SELECT COUNT(*)
         FROM stock s
         INNER JOIN medicines m
             ON s.MedicineID = m.MedicineID
         WHERE m.Status = 'ACTIVE'
           AND s.ExpiryDate >= CURDATE()
           AND s.ExpiryDate <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
           AND s.Quantity > 0) AS BatchesNearingExpiry;
END ;;
DELIMITER ;
/*!50003 SET sql_mode              = @saved_sql_mode */ ;
/*!50003 SET character_set_client  = @saved_cs_client */ ;
/*!50003 SET character_set_results = @saved_cs_results */ ;
/*!50003 SET collation_connection  = @saved_col_connection */ ;

--
-- Current Database: `smart_medical_inventory`
--

USE `smart_medical_inventory`;

--
-- Final view structure for view `v_customer_order_totals`
--

/*!50001 DROP VIEW IF EXISTS `v_customer_order_totals`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = cp850 */;
/*!50001 SET character_set_results     = cp850 */;
/*!50001 SET collation_connection      = cp850_general_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `v_customer_order_totals` AS select `o`.`OrderID` AS `OrderID`,`o`.`CustomerID` AS `CustomerID`,`o`.`OrderDate` AS `OrderDate`,`o`.`OrderStatus` AS `OrderStatus`,`o`.`PaymentStatus` AS `PaymentStatus`,`o`.`PaymentMode` AS `PaymentMode`,coalesce(sum(`oi`.`TotalPrice`),0.00) AS `TotalAmount` from (`customer_orders` `o` left join `customer_order_items` `oi` on((`o`.`OrderID` = `oi`.`OrderID`))) group by `o`.`OrderID`,`o`.`CustomerID`,`o`.`OrderDate`,`o`.`OrderStatus`,`o`.`PaymentStatus`,`o`.`PaymentMode` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `v_purchase_totals`
--

/*!50001 DROP VIEW IF EXISTS `v_purchase_totals`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = cp850 */;
/*!50001 SET character_set_results     = cp850 */;
/*!50001 SET collation_connection      = cp850_general_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `v_purchase_totals` AS select `p`.`PurchaseID` AS `PurchaseID`,`p`.`SupplierID` AS `SupplierID`,`p`.`UserID` AS `UserID`,`p`.`PurchaseDate` AS `PurchaseDate`,`p`.`InvoiceNo` AS `InvoiceNo`,`p`.`PaymentMode` AS `PaymentMode`,coalesce(sum(`pi`.`TotalPrice`),0.00) AS `TotalAmount` from (`purchases` `p` left join `purchase_items` `pi` on((`pi`.`PurchaseID` = `p`.`PurchaseID`))) group by `p`.`PurchaseID`,`p`.`SupplierID`,`p`.`UserID`,`p`.`PurchaseDate`,`p`.`InvoiceNo`,`p`.`PaymentMode` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `v_sales_totals`
--

/*!50001 DROP VIEW IF EXISTS `v_sales_totals`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = cp850 */;
/*!50001 SET character_set_results     = cp850 */;
/*!50001 SET collation_connection      = cp850_general_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `v_sales_totals` AS select `s`.`SaleID` AS `SaleID`,`s`.`CustomerID` AS `CustomerID`,`s`.`UserID` AS `UserID`,`s`.`SaleDate` AS `SaleDate`,`s`.`PaymentMode` AS `PaymentMode`,coalesce(sum(`si`.`TotalPrice`),0.00) AS `TotalAmount` from (`sales` `s` left join `sales_items` `si` on((`si`.`SaleID` = `s`.`SaleID`))) group by `s`.`SaleID`,`s`.`CustomerID`,`s`.`UserID`,`s`.`SaleDate`,`s`.`PaymentMode` */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-11-15 16:38:49
