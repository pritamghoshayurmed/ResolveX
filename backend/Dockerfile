# syntax=docker/dockerfile:1.7
# One image recipe for every service: docker build --build-arg SERVICE=accounts-service .
ARG SERVICE

FROM maven:3.9-eclipse-temurin-25 AS build
ARG SERVICE
WORKDIR /src
COPY pom.xml .
COPY libs libs
COPY services services
RUN --mount=type=cache,target=/root/.m2 \
    mvn -q -B -pl services/${SERVICE} -am package -DskipTests

FROM eclipse-temurin:25-jre
ARG SERVICE
# /keys is the mount point for accounts-service's signing key volume; owning it lets Docker initialise
# the named volume with the same ownership, so the non-root user can create the key on first start.
RUN groupadd --system app && useradd --system --gid app --home /app app \
    && mkdir -p /keys && chown app:app /keys
WORKDIR /app
COPY --from=build /src/services/${SERVICE}/target/app.jar app.jar
USER app
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"
EXPOSE 8000-8106
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
