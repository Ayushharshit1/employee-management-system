# ---- Build stage ----
FROM maven:3.10.0-eclipse-temurin-27-alpine AS build
WORKDIR /app

# Cache Maven dependencies before copying source code
COPY pom.xml .
RUN mvn dependency:go-offline -B

COPY src ./src
RUN mvn clean package -DskipTests -B

# ---- Runtime stage ----
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

RUN addgroup -S emsgroup && adduser -S emsuser -G emsgroup

COPY --from=build /app/target/*.jar app.jar
RUN chown emsuser:emsgroup app.jar

USER emsuser

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD sh -c 'wget -qO- http://localhost:${PORT:-8080}/actuator/health | grep -q "\"UP\""' || exit 1

ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]
