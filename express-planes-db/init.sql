CREATE TABLE IF NOT EXISTS airplanes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    manufacturer VARCHAR(100) NOT NULL,
    model VARCHAR(100) NOT NULL,
    year INT NOT NULL,
    capacity INT NOT NULL,
    registration VARCHAR(20) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT INTO airplanes (manufacturer, model, year, capacity, registration) VALUES
('Boeing', '737-800', 2015, 189, 'N12345'),
('Airbus', 'A320', 2018, 180, 'N67890'),
('Boeing', '787 Dreamliner', 2020, 242, 'N11111'),
('Airbus', 'A350', 2019, 325, 'N22222'),
('Boeing', '777-300ER', 2017, 365, 'N33333'),
('Embraer', 'E190', 2016, 114, 'N44444'),
('Bombardier', 'CRJ-900', 2014, 90, 'N55555'),
('Airbus', 'A380', 2021, 525, 'N66666');

